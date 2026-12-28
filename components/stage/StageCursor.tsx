import type { Ref } from "react";
import { cn } from "@/utils/utils";

interface StageCursorProps {
  ref: Ref<HTMLDivElement>;
  /** 커서와 이름표의 색상 클래스. */
  className: string;
}

/** 이름표가 있는 사용자 커서. 위치와 이름은 무대에서 지정한다. */
export function StageCursor({ ref, className }: StageCursorProps) {
  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        "group/cursor pointer-events-none invisible absolute top-0 left-0 z-10 flex drop-shadow-[0_2px_3px_#1b181d40] will-change-transform group-data-fallback/stage:hidden",
        className,
      )}
    >
      <svg
        viewBox="0 0 22 27"
        className="h-[21px] w-[17px] shrink-0 sm:h-[27px] sm:w-[22px]"
      >
        <path
          d="M2 2V21.2L6.9 16.8 10.2 24.4 14 22.8 10.7 15.3 17.4 15Z"
          fill="currentColor"
          stroke="#fff"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      <span className="mt-[15px] -ml-1 h-[22px] max-w-[62px] truncate rounded-[5px] bg-current px-[7px] text-[13px] leading-[22px] font-semibold [-webkit-text-fill-color:#fff] group-data-flipped/cursor:-translate-x-[calc(100%+12px)] sm:mt-5 sm:h-[27px] sm:max-w-[116px] sm:rounded-md sm:px-2.5 sm:text-stage-label sm:leading-[27px]" />
    </div>
  );
}
