import { Flex } from "antd";
import classes from "./Panel.module.css";
import { ReactNode } from "react";

export default function Panel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Flex className={`${classes.panel} ${className ?? ""}`} vertical gap={12}>
      {children}
    </Flex>
  );
}
