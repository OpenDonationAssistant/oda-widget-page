/**
 * @jest-environment node
 */
jest.mock("@opendonationassistant/actions-service", () => ({
  getActions: jest.fn(),
  addAction: jest.fn(),
  updateActions: jest.fn(),
  enableActions: jest.fn(),
  disableActions: jest.fn(),
  deleteActions: jest.fn(),
}))
jest.mock("uuidv7", () => {
  let counter = 0
  return { uuidv7: () => `temp-${++counter}` }
})
jest.mock("../utils", () => {
  class ObjectWrapper<T> {
    public value: T | null
    constructor(value: T | null) {
      this.value = value
    }
  }
  return { ObjectWrapper }
})

import {
  addAction,
  deleteActions,
  disableActions,
  enableActions,
  getActions,
  updateActions,
} from "@opendonationassistant/actions-service"
import type { ActionControllerApiActionDto } from "@opendonationassistant/actions-service"
import { DefaultActionsStore, groupActionsByCategory } from "./ActionsStore"

type CustomAction = ActionControllerApiActionDto

const mockedGetActions = getActions as unknown as jest.Mock
const mockedAddAction = addAction as unknown as jest.Mock
const mockedUpdateActions = updateActions as unknown as jest.Mock
const mockedEnableActions = enableActions as unknown as jest.Mock
const mockedDisableActions = disableActions as unknown as jest.Mock
const mockedDeleteActions = deleteActions as unknown as jest.Mock

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0))

const createStore = () => new DefaultActionsStore("recipient-1", "token-1")

const action = (
  id: string,
  category: string,
  name: string,
  overrides: Partial<CustomAction> = {},
): CustomAction => ({
  id,
  name,
  price: { major: 1, minor: 0, currency: "RUB" },
  category,
  game: "",
  provider: "streamer",
  enabled: true,
  payload: {},
  ...overrides,
})

describe("groupActionsByCategory", () => {
  it("sorts categories and actions by name", () => {
    const actions = [
      action("1", "Zeta", "Beta"),
      action("2", "Alpha", "Zeta"),
      action("3", "Alpha", "Alpha"),
    ]

    expect(groupActionsByCategory(actions)).toEqual([
      ["Alpha", [action("3", "Alpha", "Alpha"), action("2", "Alpha", "Zeta")]],
      ["Zeta", [action("1", "Zeta", "Beta")]],
    ])
  })
})

describe("DefaultActionsStore", () => {
  beforeEach(() => {
    mockedGetActions.mockReset()
    mockedAddAction.mockReset()
    mockedUpdateActions.mockReset()
    mockedEnableActions.mockReset()
    mockedDisableActions.mockReset()
    mockedDeleteActions.mockReset()
  })

  it("loads actions in the constructor", async () => {
    const actions = [action("1", "Group", "Action")]
    mockedGetActions.mockResolvedValue({ data: actions })

    const store = createStore()

    expect(store.loading).toBe(true)
    expect(mockedGetActions).toHaveBeenCalledWith(
      expect.objectContaining({
        query: { recipientId: "recipient-1", provider: "streamer" },
        headers: { Authorization: "Bearer token-1" },
        throwOnError: true,
      }),
    )

    await flushPromises()

    expect(store.loading).toBe(false)
    expect(store.loaded).toBe(true)
    expect(store.actions).toEqual(actions)
  })

  it("reloads actions using the recipient from the constructor", async () => {
    mockedGetActions
      .mockResolvedValueOnce({ data: [action("1", "Group", "Old")] })
      .mockResolvedValueOnce({ data: [action("2", "Group", "New")] })
    const store = createStore()
    await flushPromises()

    const reloaded = await store.reload()

    expect(reloaded).toEqual([action("2", "Group", "New")])
    expect(store.actions).toEqual([action("2", "Group", "New")])
    expect(mockedGetActions).toHaveBeenCalledTimes(2)
    expect(mockedGetActions).toHaveBeenLastCalledWith(
      expect.objectContaining({
        query: { recipientId: "recipient-1", provider: "streamer" },
      }),
    )
  })

  it("groups the loaded actions", async () => {
    mockedGetActions.mockResolvedValue({
      data: [
        action("1", "Group", "First"),
        action("2", "Group", "Second"),
      ],
    })
    const store = createStore()

    expect(store.groups).toEqual([])

    await flushPromises()

    expect(store.groups).toEqual([
      ["Group", [action("1", "Group", "First"), action("2", "Group", "Second")]],
    ])
  })

  it("exposes load errors", async () => {
    const error = new Error("failed")
    mockedGetActions.mockRejectedValue(error)
    const store = createStore()

    await flushPromises()

    expect(store.error).toBe(error)
    expect(store.loaded).toBe(false)
    expect(store.loading).toBe(false)
  })

  it("buffers local changes without calling the service", async () => {
    mockedGetActions.mockResolvedValue({
      data: [
        action("1", "Group", "Action"),
        action("2", "Group", "Other"),
      ],
    })
    const store = createStore()
    await flushPromises()

    store.renameAction("1", "Renamed")
    store.setPrice("1", 7)
    store.setEnabled("1", false)
    store.removeActions(["2"])
    store.addAction("New", "Group")

    expect(store.hasChanges).toBe(true)
    expect(store.actions).toHaveLength(2)
    expect(store.actions.find((item) => item.id === "1")).toMatchObject({
      name: "Renamed",
      price: { major: 7 },
      enabled: false,
    })
    expect(store.actions.some((item) => item.name === "New")).toBe(true)
    expect(mockedAddAction).not.toHaveBeenCalled()
    expect(mockedUpdateActions).not.toHaveBeenCalled()
    expect(mockedEnableActions).not.toHaveBeenCalled()
    expect(mockedDisableActions).not.toHaveBeenCalled()
    expect(mockedDeleteActions).not.toHaveBeenCalled()
  })

  it("copies a group locally with new temporary ids", async () => {
    mockedGetActions.mockResolvedValue({
      data: [
        action("1", "Group", "Action", {
          enabled: false,
          price: { major: 3, minor: 5, currency: "USD" },
          payload: { key: { value: "value" } },
          game: "game",
        }),
      ],
    })
    const store = createStore()
    await flushPromises()

    store.copyGroup("Group", "Group copy")

    expect(store.actions).toHaveLength(2)
    const copy = store.actions.find((item) => item.id !== "1")
    expect(copy).toMatchObject({
      name: "Action",
      category: "Group copy",
      enabled: false,
      price: { major: 3, minor: 5, currency: "USD" },
      payload: { key: { value: "value" } },
      game: "game",
    })
    expect(copy?.id).not.toBe("1")
    expect(mockedAddAction).not.toHaveBeenCalled()
    expect(mockedDisableActions).not.toHaveBeenCalled()
  })

  it("saves only the changes and reloads the actions", async () => {
    const initial = [
      action("1", "Group", "Alpha"),
      action("2", "Group", "Beta"),
      action("3", "Other", "Gamma"),
      action("4", "Other", "Delta"),
    ]
    const reloaded = [
      action("1", "Group", "Alpha 2", {
        price: { major: 5, minor: 0, currency: "RUB" },
      }),
      action("2", "Group", "Beta", { enabled: false }),
      action("4", "Other", "Delta"),
      action("server-new", "Other", "New"),
    ]
    mockedGetActions
      .mockResolvedValueOnce({ data: initial })
      .mockResolvedValueOnce({ data: reloaded })
    mockedDeleteActions.mockResolvedValue({
      data: { success: true, message: "", ids: ["3"] },
    })
    mockedUpdateActions.mockResolvedValue({
      data: [{ success: true, message: "", action: reloaded[0] }],
    })
    mockedDisableActions.mockResolvedValue({
      data: { success: true, message: "", ids: ["2"] },
    })
    mockedEnableActions.mockResolvedValue({
      data: { success: true, message: "", ids: [] },
    })
    mockedAddAction.mockResolvedValue({
      data: [{ success: true, message: "", action: reloaded[3] }],
    })
    const store = createStore()
    await flushPromises()

    store.renameAction("1", "Alpha 2")
    store.setPrice("1", 5)
    store.setEnabled("2", false)
    store.removeActions(["3"])
    store.addAction("New", "Other")

    expect(store.hasChanges).toBe(true)

    await store.save()

    expect(mockedDeleteActions).toHaveBeenCalledWith(
      expect.objectContaining({ body: { ids: ["3"] }, throwOnError: true }),
    )
    expect(mockedUpdateActions).toHaveBeenCalledWith(
      expect.objectContaining({
        body: {
          actions: [
            {
              id: "1",
              name: "Alpha 2",
              price: { major: 5, minor: 0, currency: "RUB" },
              category: "Group",
            },
          ],
        },
      }),
    )
    expect(mockedEnableActions).not.toHaveBeenCalled()
    expect(mockedDisableActions).toHaveBeenCalledTimes(1)
    expect(mockedDisableActions).toHaveBeenCalledWith(
      expect.objectContaining({ body: { ids: ["2"] } }),
    )
    expect(mockedAddAction).toHaveBeenCalledWith(
      expect.objectContaining({
        body: {
          actions: [
            {
              name: "New",
              category: "Other",
              game: "",
              price: { major: 1, minor: 0, currency: "RUB" },
              payload: {},
              parameters: [],
              provider: "streamer",
              enabled: true,
            },
          ],
        },
      }),
    )
    expect(mockedGetActions).toHaveBeenCalledTimes(2)
    expect(store.actions).toEqual(reloaded)
    expect(store.hasChanges).toBe(false)
    expect(store.saving).toBe(false)
  })

  it("creates newly added actions already disabled without a follow-up call", async () => {
    mockedGetActions
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({
        data: [action("server-1", "Group", "Off", { enabled: false })],
      })
    mockedAddAction.mockResolvedValue({
      data: [
        {
          success: true,
          message: "",
          action: action("server-1", "Group", "Off", { enabled: false }),
        },
      ],
    })
    mockedDisableActions.mockResolvedValue({
      data: { success: true, message: "", ids: ["server-1"] },
    })
    const store = createStore()
    await flushPromises()

    store.addAction("Off", "Group")
    const localId = store.actions[0].id
    store.setEnabled(localId, false)

    await store.save()

    expect(mockedAddAction).toHaveBeenCalledTimes(1)
    expect(mockedAddAction).toHaveBeenCalledWith(
      expect.objectContaining({
        body: {
          actions: [
            expect.objectContaining({
              name: "Off",
              category: "Group",
              enabled: false,
            }),
          ],
        },
      }),
    )
    expect(mockedDisableActions).not.toHaveBeenCalled()
    expect(mockedUpdateActions).not.toHaveBeenCalled()
    expect(mockedEnableActions).not.toHaveBeenCalled()
    expect(mockedDeleteActions).not.toHaveBeenCalled()
    expect(store.hasChanges).toBe(false)
  })

  it("keeps changes when a save command fails", async () => {
    mockedGetActions.mockResolvedValue({
      data: [action("1", "Group", "Alpha")],
    })
    mockedUpdateActions.mockResolvedValue({
      data: [
        {
          success: false,
          message: "failed",
          action: action("1", "Group", "Alpha"),
        },
      ],
    })
    const store = createStore()
    await flushPromises()

    store.renameAction("1", "Changed")

    await expect(store.save()).rejects.toThrow("Failed to update actions")
    expect(store.saving).toBe(false)
    expect(store.hasChanges).toBe(true)
    expect(mockedGetActions).toHaveBeenCalledTimes(1)
  })

  it("allows clearing a name while editing but refuses to save a blank one", async () => {
    mockedGetActions.mockResolvedValue({
      data: [action("1", "Group", "Alpha")],
    })
    const store = createStore()
    await flushPromises()

    store.renameAction("1", "")

    expect(store.actions[0].name).toBe("")
    expect(store.hasChanges).toBe(true)
    await expect(store.save()).rejects.toThrow("Action name is required")
    expect(store.saving).toBe(false)
    expect(mockedUpdateActions).not.toHaveBeenCalled()
    expect(mockedGetActions).toHaveBeenCalledTimes(1)
  })
})
