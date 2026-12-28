import type { ReactNode } from "react";

interface StagePanelProps {
  /** 스크린에 표시하는 제목. 화면에는 캔버스로 그리므로 스크린 리더에만 전달한다. */
  heading: string;
  description: ReactNode;
  children: ReactNode;
}

/** 스크린 아래 바닥에 배치하는 화면별 설명과 입력 영역 */
export function StagePanel({ heading, description, children }: StagePanelProps) {
  return (
    <>
      <h1
        aria-live="polite"
        className="sr-only group-data-fallback/stage:not-sr-only group-data-fallback/stage:absolute! group-data-fallback/stage:inset-x-5 group-data-fallback/stage:top-[14svh] group-data-fallback/stage:text-center group-data-fallback/stage:text-3xl group-data-fallback/stage:font-semibold"
      >
        {heading}
      </h1>
      <section className="absolute inset-x-0 top-[calc(var(--stage-floor)+var(--stage-gap))] flex flex-col items-center px-5 text-center">
        <p className="text-stage-body font-medium tracking-[-0.012em]">
          {description}
        </p>
        <div className="mt-[clamp(14px,2.5svh,24px)] w-full max-w-96">
          {children}
        </div>
      </section>
    </>
  );
}
