import { Flex } from "antd";
import { ReactNode } from "react";
import { InputNumber as AndInputNumber } from "antd";
import classes from "./InputNumber.module.css";

export default function InputNumber({
  value,
  onChange,
  addon,
  increment,
  className,
  min,
  precision,
  ariaLabel
}: {
  value: number;
  onChange: (value: number) => void;
  addon?: ReactNode;
  increment?: number;
  className?: string;
  min?: number;
  precision?: number;
  ariaLabel?: string;
}) {
  return (
    <>
      <Flex
        vertical={false}
        gap={5}
        className={`${classes.inputcontainer} ${className ? className : ""}`}
      >
        <button
          className={classes.button}
          onClick={() => onChange(value - (increment ? increment : 1))}
        >
          <span className="material-symbols-sharp">remove</span>
        </button>
        <AndInputNumber
          min={min}
          precision={precision}
          value={value}
          addonAfter={addon}
          aria-label={ariaLabel}
          className={`${classes.value} ${
            addon ? classes.valuewithaddon : classes.valuewithoutaddon
          }`}
          onChange={(newValue) => {
            if (newValue === null) return;
            onChange(newValue);
          }}
        />
        <button
          className={classes.button}
          onClick={() => onChange(value - 1 + 1 + (increment ? increment : 1))}
        >
          <span className="material-symbols-sharp">add</span>
        </button>
      </Flex>
    </>
  );
}
