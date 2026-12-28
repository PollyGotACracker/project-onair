"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { ThemeToggle } from "@/components/layouts/ThemeToggle";
import { Wordmark } from "@/components/layouts/Wordmark";
import { StageAvatarButton } from "@/components/stage/StageAvatarButton";
import { StageCursor } from "@/components/stage/StageCursor";
import { createShareStage, type ShareStage } from "@/lib/share-stage/share-stage";
import type { StageView } from "@/lib/share-stage/view";

/** 화면별로 무대에 전달하는 내용. 생략한 값은 이전 화면의 값을 유지한다. */
export interface StageViewInput extends Partial<StageView> {
  onAvatarIndexChange?: (index: number) => void;
}

type StageViewState = StageView & StageViewInput;

const DEFAULT_VIEW: StageViewState = {
  step: "main",
  isHost: true,
  heading: "",
  title: "",
  nickname: "",
  avatarIndex: 0,
};

const StageViewContext = createContext<(input: StageViewInput) => void>(
  () => {},
);

/** 현재 화면의 내용을 무대에 전달하는 훅. 렌더링마다 새로 생성되지 않는 객체를 전달해야 한다. */
export function useStageView(input: StageViewInput): void {
  const updateView = useContext(StageViewContext);
  useEffect(() => updateView(input), [updateView, input]);
}

interface ShareStageLayoutProps {
  children: ReactNode;
}

/** 곡면 벽의 공유 화면, 사용자 커서, 상단 메뉴를 표시하고 그 아래에 화면별 입력 영역을 배치하는 레이아웃 */
export function ShareStageLayout({ children }: ShareStageLayoutProps) {
  const containerRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const floorMarkerRef = useRef<HTMLDivElement>(null);
  const hostCursorRef = useRef<HTMLDivElement>(null);
  const guestCursorRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<ShareStage | null>(null);
  const [view, setView] = useState<StageViewState | null>(null);
  const updateView = useCallback(
    (input: StageViewInput) =>
      setView((current) => ({ ...(current ?? DEFAULT_VIEW), ...input })),
    [],
  );

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const floorMarker = floorMarkerRef.current;
    const hostCursor = hostCursorRef.current;
    const guestCursor = guestCursorRef.current;
    if (!container || !canvas || !floorMarker || !hostCursor || !guestCursor)
      return;

    const stage = createShareStage({
      container,
      canvas,
      floorMarker,
      hostCursor,
      guestCursor,
    });
    stageRef.current = stage;
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (view) stageRef.current?.setView(view);
  }, [view]);

  return (
    <main
      ref={containerRef}
      className="group/stage relative min-h-(--stage-height) flex-1 overflow-hidden bg-stage-ground break-keep text-stage-ink data-fallback:[--avatar-size:6rem] data-fallback:[--avatar-x:calc(50vw-3rem)] data-fallback:[--avatar-y:calc(var(--stage-floor)-7rem)]"
    >
      <canvas
        ref={canvasRef}
        aria-hidden
        className="absolute inset-0 size-full group-data-fallback/stage:hidden"
      />
      <div
        ref={floorMarkerRef}
        aria-hidden
        className="absolute top-(--stage-floor)"
      />
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-[clamp(18px,2.8vw,44px)] py-[clamp(14px,2.4svh,24px)] text-stage-on-wall group-data-fallback/stage:text-stage-ink">
        <Wordmark className="text-[length:var(--text-stage-brand)]" />
        <ThemeToggle className="-my-1.5 -mr-2.5 size-11 [&_svg]:size-5" />
      </header>
      <StageViewContext value={updateView}>{children}</StageViewContext>
      <StageCursor ref={hostCursorRef} className="text-stage-accent" />
      <StageCursor ref={guestCursorRef} className="text-stage-print" />
      {view?.onAvatarIndexChange && (
        <StageAvatarButton
          avatarIndex={view.avatarIndex}
          isHost={view.isHost}
          onAvatarIndexChange={view.onAvatarIndexChange}
        />
      )}
    </main>
  );
}
