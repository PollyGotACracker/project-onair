import { type ComponentProps, type ReactNode, useId } from "react";
import { StageCodeInput } from "@/components/stage/StageCodeInput";
import { cn } from "@/utils/utils";

interface StageFieldProps extends ComponentProps<"input"> {
  label: string;
  error?: string | null;
  /** 글자 수가 정해진 코드를 한 칸에 한 글자씩 표시할 때의 칸 수. */
  codeLength?: number;
  /** 입력칸 오른쪽에 표시하는 버튼. */
  children?: ReactNode;
}

/** 라벨과 오류 문구가 있는 입력칸 */
export function StageField({
  label,
  error,
  codeLength,
  children,
  className,
  ...inputProps
}: StageFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const fieldProps = {
    id,
    autoComplete: "off",
    spellCheck: false,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
  };

  return (
    <div className="text-left">
      <label
        htmlFor={id}
        className="mb-[7px] block text-stage-label font-semibold"
      >
        {label}
      </label>
      <div
        className={cn(
          "flex h-(--stage-control-height) rounded-[10px]",
          codeLength
            ? "bg-stage-code"
            : "bg-stage-field shadow-xs focus-within:ring-2 focus-within:ring-stage-ink",
          error && "ring-2 ring-stage-error focus-within:ring-stage-error",
        )}
      >
        {codeLength ? (
          <StageCodeInput
            {...inputProps}
            {...fieldProps}
            value={String(inputProps.value ?? "")}
            length={codeLength}
          />
        ) : (
          <input
            {...fieldProps}
            className={cn(
              "min-w-0 flex-1 bg-transparent px-[18px] text-stage-control font-medium outline-none placeholder:text-stage-hint",
              className,
            )}
            {...inputProps}
          />
        )}
        {children}
      </div>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-2 text-stage-label font-semibold text-stage-error"
        >
          {error}
        </p>
      )}
    </div>
  );
}
