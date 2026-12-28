"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { CursorIcon } from "@/components/common/CursorIcon";
import {
  type CursorShare,
  OWN_CURSOR_ID,
} from "@/lib/cursor";
import { cn } from "@/utils/utils";

/** 흰색 이름과 구분되는 참여자별 커서 색상. */
const CURSOR_COLORS = [
  "text-[#2356c4]",
  "text-[#b3261e]",
  "text-[#1b7a43]",
  "text-[#7b3fb5]",
  "text-[#9a4a00]",
  "text-[#0b6b7d]",
  "text-[#a8246b]",
  "text-[#1b181d]",
];

/** 터치한 손을 뗀 뒤 커서를 표시하는 시간(밀리초). */
const TOUCH_CURSOR_MS = 3000;

interface SharedCursorsProps {
  cursorShare: CursorShare;
  /** 공유 영상의 가로세로 비율. */
  ratio: number;
}

/**
 * 공유 영상 위에서 본인의 커서를 추적해 공유하고 모든 참여자의 커서를 표시하는 컴포넌트.
 * 본인은 기본 마우스 모양을 유지하고 닉네임만 표시한다.
 */
export function SharedCursors({ cursorShare, ratio }: SharedCursorsProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const cursors = useSyncExternalStore(
    cursorShare.subscribe,
    cursorShare.getCursors,
    cursorShare.getCursors,
  );

  useEffect(() => {
    const root = document.documentElement;
    let releaseTimer: ReturnType<typeof setTimeout> | undefined;

    function handleMove({ clientX, clientY, target }: PointerEvent) {
      clearTimeout(releaseTimer);
      const bounds = screenRef.current?.getBoundingClientRect();
      if (!bounds) return;
      // 화면 크기가 달라도 영상의 같은 지점을 가리키도록 영상 기준의 비율로 계산한다.
      const x = (clientX - bounds.left) / bounds.width;
      const y = (clientY - bounds.top) / bounds.height;
      const isInside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      // 영상을 덮은 대화상자, 메뉴와 버튼 위의 움직임은 제외한다.
      const isOnScreen =
        target instanceof Node &&
        overlayRef.current?.parentElement?.contains(target);
      cursorShare.move(isInside && isOnScreen ? { x, y } : null);
    }

    function removeCursor() {
      clearTimeout(releaseTimer);
      cursorShare.move(null);
    }

    function handleLeave({ pointerType }: PointerEvent) {
      if (pointerType === "mouse") {
        removeCursor();
        return;
      }
      clearTimeout(releaseTimer);
      releaseTimer = setTimeout(removeCursor, TOUCH_CURSOR_MS);
    }

    function handleVisibilityChange() {
      if (document.hidden) removeCursor();
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerdown", handleMove);
    root.addEventListener("pointerleave", handleLeave);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerdown", handleMove);
      root.removeEventListener("pointerleave", handleLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      removeCursor();
    };
  }, [cursorShare]);

  useEffect(() => {
    // 영상만 전체 화면이 되면 다른 요소가 가려지므로 커서를 popover로 영상 위에 표시한다.
    function handleFullscreenChange() {
      const overlay = overlayRef.current;
      if (!overlay) return;
      const isVideoFullscreen =
        document.fullscreenElement instanceof HTMLVideoElement;
      overlay.popover = isVideoFullscreen ? "manual" : null;
      if (isVideoFullscreen && !overlay.matches(":popover-open"))
        overlay.showPopover();
    }

    // 전체 화면을 유지한 채 공유를 다시 시작하면 fullscreenchange가 발생하지 않는다.
    handleFullscreenChange();
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  return (
    <div
      ref={overlayRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 flex size-full items-center justify-center overflow-hidden bg-transparent [container-type:size]"
    >
      <div
        ref={screenRef}
        className="relative shrink-0"
        style={{
          width: `min(100cqw, ${100 * ratio}cqh)`,
          aspectRatio: ratio,
        }}
      >
        {cursors.map(
          ({ id, nickname, colorIndex, position }) =>
            position && (
              <div
                key={id}
                className={cn(
                  "absolute drop-shadow-[0_2px_3px_#1b181d40]",
                  id !== OWN_CURSOR_ID &&
                    "transition-[left,top] duration-75 ease-linear motion-reduce:transition-none",
                  CURSOR_COLORS[colorIndex % CURSOR_COLORS.length],
                )}
                style={{
                  left: `${position.x * 100}%`,
                  top: `${position.y * 100}%`,
                }}
              >
                {id !== OWN_CURSOR_ID && (
                  <CursorIcon className="absolute -top-0.5 -left-0.5 size-5 sm:size-6" />
                )}
                <span
                  className={cn(
                    "absolute max-w-28 truncate rounded-md bg-current px-2 text-sm leading-6 font-semibold [-webkit-text-fill-color:#fff] sm:max-w-40",
                    position.x > 0.7 ? "right-1" : "left-4",
                    position.y > 0.85 ? "bottom-1" : "top-5",
                  )}
                >
                  {nickname}
                </span>
              </div>
            ),
        )}
      </div>
    </div>
  );
}
