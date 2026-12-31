import { Flex, Input } from "antd";
import { MouseEventHandler, useState } from "react";
import classes from "./EditableString.module.css";
import { observer } from "mobx-react-lite";
import EditIcon from "../../icons/EditIcon";
import { NotBorderedIconButton } from "../IconButton/IconButton";
import CheckIcon from "../../icons/CheckIcon";
import { useTranslation } from "react-i18next";

export const BaseEditableString = observer(
  ({
    label,
    placeholder,
    onChange,
    onClick,
    className,
    size,
    disabled,
  }: {
    label: string;
    placeholder?: string;
    onChange: (newValue: string) => void;
    onClick?: MouseEventHandler<HTMLDivElement>;
    className?: string;
    size: "small" | "normal";
    disabled?: boolean;
  }) => {
    const { t } = useTranslation();
    const [edit, setEdit] = useState<boolean>(false);
    const [value, setValue] = useState<string>();
    const save = () => {
      onChange(value ?? "");
      setEdit(false);
    };

    return (
      <>
        {!edit && (
          <Flex justify="center" align="center" className={className}>
            <div
              className={`${size === "normal" ? classes.variablename : classes.smallvariablename}`}
              onClick={onClick}
            >
              {label === null || label === undefined || label === ""
                ? placeholder
                : label}
            </div>
            <NotBorderedIconButton
              title={t("editable-string-edit")}
              disabled={disabled}
              onClick={() => {
                setValue(label);
                setEdit(true);
              }}
            >
              <EditIcon />
            </NotBorderedIconButton>
          </Flex>
        )}
        {edit && (
          <Flex align="center" gap={6} className={className}>
            <Input
              autoFocus
              aria-label={label}
              style={{ height: "38px" }}
              value={value}
              onChange={(value) => {
                setValue((old) => value.target.value);
              }}
              onClick={(event) => event.stopPropagation()}
              onPressEnter={save}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setEdit(false);
                }
              }}
            />
            <NotBorderedIconButton
              title={t("editable-string-save")}
              onClick={save}
            >
              <CheckIcon color="var(--oda-color-1000)" />
            </NotBorderedIconButton>
          </Flex>
        )}
      </>
    );
  },
);

export const EditableString = observer(
  ({
    label,
    placeholder,
    onChange,
    onClick,
    className,
    disabled,
  }: {
    label: string;
    placeholder?: string;
    onChange: (newValue: string) => void;
    onClick?: MouseEventHandler<HTMLDivElement>;
    className?: string;
    disabled?: boolean;
  }) => {
    return (
      <BaseEditableString
        label={label}
        placeholder={placeholder}
        onChange={onChange}
        onClick={onClick}
        className={className}
        disabled={disabled}
        size="normal"
      />
    );
  },
);

export const SmallEditableString = observer(
  ({
    label,
    placeholder,
    onChange,
    onClick,
    className,
    disabled,
  }: {
    label: string;
    placeholder?: string;
    onChange: (newValue: string) => void;
    onClick?: MouseEventHandler<HTMLDivElement>;
    className?: string;
    disabled?: boolean;
  }) => {
    return (
      <BaseEditableString
        label={label}
        placeholder={placeholder}
        onChange={onChange}
        onClick={onClick}
        className={className}
        disabled={disabled}
        size="small"
      />
    );
  },
);
