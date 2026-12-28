"use client";

import { AlertTriangle, MonitorX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { createScreenShare } from "@/lib/screen-share";
import type { ParticipantSession } from "@/types/participant";
import { getErrorMessage } from "@/utils/error";

interface HostScreenPanelProps {
  role: "host" | "participant";
  channelId: string;
  session: ParticipantSession;
}

/** 전체 화면 보기 버튼이 대상으로 삼는 화면 공유 영역의 DOM id. */
export const HOST_SCREEN_STAGE_ID = "host-screen-stage";

export function HostScreenPanel({
  role,
  channelId,
  session,
}: HostScreenPanelProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const screenShareRef = useRef<ReturnType<typeof createScreenShare> | null>(
    null,
  );
  const [isSharing, setIsSharing] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleError(value: unknown) {
    setError(getErrorMessage(value, "화면 공유에 실패했습니다."));
  }

  useEffect(() => {
    const video = videoRef.current;
    let isActive = true;
    try {
      const screenShare = createScreenShare(
        channelId,
        session,
        (stream) => {
          setIsSharing(stream !== null);
          // 영상과 음성 트랙이 같은 스트림으로 각각 전달되므로 한 번만 연결한다.
          if (!video || video.srcObject === stream) return;
          video.srcObject = stream;
          if (!stream) return;
          video.muted = session.isHost;
          video.play().catch((value: unknown) => {
            // 소리가 있는 자동 재생이 차단되면 음소거로 재생하고, 게스트가 컨트롤에서 해제한다.
            if (
              value instanceof DOMException &&
              value.name === "NotAllowedError"
            ) {
              video.muted = true;
              void video
                .play()
                .catch(() => setError("영상을 재생하지 못했습니다."));
            }
          });
        },
        (value) => {
          setIsReady(value);
          if (value) setError(null);
        },
        handleError,
      );
      screenShareRef.current = screenShare;
      return () => {
        isActive = false;
        screenShareRef.current = null;
        if (video) video.srcObject = null;
        screenShare.close();
      };
    } catch (value) {
      queueMicrotask(() => {
        if (isActive) handleError(value);
      });
      return () => {
        isActive = false;
      };
    }
  }, [channelId, session]);

  async function handleStartSharing(source: "screen" | "camera") {
    setError(null);
    setIsStarting(true);
    try {
      await screenShareRef.current?.start(source);
    } catch (value) {
      handleError(value);
    } finally {
      setIsStarting(false);
    }
  }

  function handleStopSharing() {
    setError(null);
    screenShareRef.current?.stop();
  }

  return (
    <div className="relative flex size-full items-center justify-center bg-stage-wall p-3 animate-in fade-in duration-300">
      <div
        id={HOST_SCREEN_STAGE_ID}
        className={`flex size-full items-center justify-center overflow-hidden rounded-lg ${isSharing ? "bg-black" : "bg-card"}`}
      >
        <video
          ref={videoRef}
          playsInline // 전체화면이 아닌 페이지 안에서 재생
          controls
          aria-label="호스트 공유 화면"
          className={`size-full object-contain ${isSharing ? "" : "hidden"}`}
        />
        {!isSharing && (
          <div className="flex flex-col items-center gap-2 px-6 text-center break-keep text-muted-foreground">
            <MonitorX className="size-8" />
            <p className="text-base">
              {role === "host"
                ? "화면 또는 카메라 공유를 시작하면 여기에 표시됩니다."
                : "호스트가 화면 또는 카메라 공유를 시작하면 여기에 표시됩니다."}
            </p>
          </div>
        )}
      </div>
      {role === "host" && (
        <div className="absolute top-8 right-8 flex gap-2">
          {isSharing ? (
            <Button
              variant="outline"
              size="sm"
              disabled={isStarting}
              onClick={handleStopSharing}
            >
              공유 중지
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                disabled={isStarting || !isReady}
                onClick={() => handleStartSharing("screen")}
              >
                화면 공유 시작
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isStarting || !isReady}
                onClick={() => handleStartSharing("camera")}
              >
                카메라 공유 시작
              </Button>
            </>
          )}
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="absolute inset-x-8 bottom-8 flex items-start gap-2 rounded-md bg-background/90 px-4 py-3 text-base break-keep text-destructive"
        >
          <AlertTriangle className="mt-1 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
