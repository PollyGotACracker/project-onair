import { type ComponentProps, type ReactNode, useId } from "react";
import { cn } from "@/utils/utils";

interface StageFieldProps extends ComponentProps<"input"> {
  label: string;
  error?: string | null;
  /** 입력칸 오른쪽에 표시하는 버튼. */
  children?: ReactNode;
}

/** 라벨과 오류 문구가 있는 입력칸 */
export function StageField({
  label,
  error,
  children,
  className,
  ...inputProps
}: StageFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;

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
          "flex h-[clamp(50px,6.2svh,58px)] rounded-[10px] bg-stage-field shadow-xs focus-within:ring-2 focus-within:ring-stage-ink",
          error && "ring-2 ring-stage-error focus-within:ring-stage-error",
        )}
      >
        <input
          id={id}
          autoComplete="off"
          spellCheck="false"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "min-w-0 flex-1 bg-transparent px-[18px] text-stage-control font-medium outline-none placeholder:text-stage-hint",
            className,
          )}
          {...inputProps}
        />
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
