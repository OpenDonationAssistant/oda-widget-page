import { Flex } from "antd";
import { ReactNode } from "react";
import classes from "./IconButton.module.css";

export function NotBorderedIconButton({
  children,
  onClick,
  className,
  title,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  className?: string;
  title?: string;
  disabled?: boolean;
}) {
  return (
    <>
      <button
        className={`${classes.button} ${classes.notbordered} ${className ? className : ""}`}
        title={title}
        disabled={disabled}
        onClick={() => {
          onClick();
        }}
      >
        <Flex align="center" gap={3}>
          {children}
        </Flex>
      </button>
    </>
  );
}

export function BorderedIconButton({
  children,
  onClick,
  title,
  disabled,
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  title?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <>
      <button
        title={title}
        disabled={disabled}
        className={`${classes.button} ${classes.bordered} ${className ? className : ""}`}
        onClick={() => {
          onClick();
        }}
      >
        <Flex align="center" gap={3}>
          {children}
        </Flex>
      </button>
    </>
  );
}
