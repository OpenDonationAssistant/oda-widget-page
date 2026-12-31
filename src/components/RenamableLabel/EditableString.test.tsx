import { fireEvent, render, screen } from "@testing-library/react";
import { EditableString } from "./EditableString";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

test("Enter saves the edited value", () => {
  const onChange = jest.fn();
  render(<EditableString label="old" onChange={onChange} />);

  fireEvent.click(screen.getByTitle("editable-string-edit"));
  const input = screen.getByLabelText("old");
  fireEvent.change(input, { target: { value: "new" } });
  fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

  expect(onChange).toHaveBeenCalledWith("new");
  expect(screen.queryByLabelText("old")).toBeNull();
});

test("Clicks inside the edit input do not propagate to ancestors", () => {
  const onParentClick = jest.fn();
  render(
    <div onClick={onParentClick}>
      <EditableString label="old" onChange={jest.fn()} />
    </div>,
  );

  fireEvent.click(screen.getByTitle("editable-string-edit"));
  onParentClick.mockClear();
  fireEvent.click(screen.getByLabelText("old"));

  expect(onParentClick).not.toHaveBeenCalled();
});
