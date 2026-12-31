import { Flex, Input } from "antd";
import { ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import SubActionButton from "../Button/SubActionButton";
import CopyIcon from "../../icons/CopyIcon";

export default function InputToCopy({
  value,
  ariaLabel,
  className,
  inputClassName,
  children,
}: {
  value: string;
  ariaLabel?: string;
  className?: string;
  inputClassName?: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [value]);

  return (
    <Flex
      vertical
      gap={3}
      align="flex-end"
      className={`full-width ${className ?? ""}`}
    >
      <Input
        readOnly
        aria-label={ariaLabel}
        className={inputClassName}
        value={value}
      />
      <Flex gap={3} justify="flex-end" className="full-width">
        {children}
        <SubActionButton
          onClick={() => {
            navigator.clipboard
              .writeText(value)
              .then(() => setCopied(true))
              .catch(() => setCopied(false));
          }}
          icon={<CopyIcon />}
        >
          {t(copied ? "input-copy-success" : "input-copy")}
        </SubActionButton>
      </Flex>
    </Flex>
  );
}
