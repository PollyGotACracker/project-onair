import { type ComponentProps, type MouseEvent, useState } from "react";
import { cn } from "@/utils/utils";

interface StageCodeInputProps extends Omit<ComponentProps<"input">, "value"> {
  value: string;
  length: number;
}

/** 한 칸에 한 글자씩 표시하는 코드 입력칸. 실제 입력은 전체를 덮는 투명한 input이 처리한다. */
export function StageCodeInput({
  value,
  length,
  onChange,
  ...inputProps
}: StageCodeInputProps) {
  const [[start, end], setSelection] = useState([0, 0]);
  const activeIndex = Math.min(end, value.length, length - 1);

  /** 입력칸의 커서와 선택 영역을 칸에 표시할 상태로 저장하는 함수. */
  function updateSelection(input: HTMLInputElement) {
    setSelection([input.selectionStart ?? 0, input.selectionEnd ?? 0]);
  }

  /** 투명한 글자의 위치가 칸과 다르므로 클릭하면 마지막 글자 뒤로 커서를 옮기는 함수. */
  function handleClick({ currentTarget }: MouseEvent<HTMLInputElement>) {
    const { selectionStart, selectionEnd, value: text } = currentTarget;
    if (selectionStart === selectionEnd)
      currentTarget.setSelectionRange(text.length, text.length);
  }

  return (
    <div className="group/code relative flex min-w-0 flex-1 gap-2 px-4 max-lg:gap-[5px] max-lg:px-3">
      {Array.from({ length }, (_, index) => (
        <span
          key={index}
          aria-hidden
          className={cn(
            "my-[13px] flex min-w-0 flex-1 items-center justify-center border-b-2 border-stage-ink/45 text-stage-control font-semibold uppercase max-lg:my-[11px] max-lg:text-base",
            value[index] && "border-stage-on-ink dark:border-stage-ink",
            index === activeIndex &&
              "shadow-stage-on-ink group-focus-within/code:border-stage-on-ink group-focus-within/code:shadow-[0_2px_0] dark:shadow-stage-ink dark:group-focus-within/code:border-stage-ink",
            index >= start &&
              index < end &&
              "group-focus-within/code:bg-stage-ink/20",
          )}
        >
          {value[index]}
        </span>
      ))}
      <input
        value={value}
        onClick={handleClick}
        onSelect={(event) => updateSelection(event.currentTarget)}
        onChange={(event) => {
          updateSelection(event.currentTarget);
          onChange?.(event);
        }}
        className="absolute inset-0 size-full cursor-text bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent"
        {...inputProps}
      />
    </div>
  );
}
