import { Flex, Spin } from "antd"
import { observer } from "mobx-react-lite"
import { type CSSProperties, type ReactNode } from "react"

export interface Loadable {
  readonly loading: boolean
}

export interface LoadingProps {
  store: Loadable
  children?: ReactNode
  className?: string
  style?: CSSProperties
}

export const Loading = observer(
  ({ store, children, className, style }: LoadingProps) => {
    if (store.loading) {
      return (
        <Flex
          className={className}
          justify="center"
          align="center"
          style={{ minHeight: 120, ...style }}
        >
          <Spin size="large" />
        </Flex>
      )
    }
    return <>{children}</>
  },
)
