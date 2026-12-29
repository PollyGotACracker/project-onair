"use client";

import { AlertTriangle, MonitorX, SwitchCamera } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SharedCursors } from "@/components/channel/SharedCursors";
import { Button } from "@/components/ui/button";
import type { CursorShare } from "@/lib/cursor";
import { type CameraFacing, createScreenShare } from "@/lib/screen-share";
import type { ParticipantSession } from "@/types/participant";
import { getErrorMessage } from "@/utils/error";

interface HostScreenPanelProps {
  role: "host" | "participant";
  channelId: string;
  session: ParticipantSession;
  cursorShare: CursorShare;
}

/** 전체 화면 보기 버튼이 대상으로 삼는 화면 공유 영역의 DOM id. */
export const HOST_SCREEN_STAGE_ID = "host-screen-stage";

export function HostScreenPanel({
  role,
  channelId,
  session,
  cursorShare,
}: HostScreenPanelProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const screenShareRef = useRef<ReturnType<typeof createScreenShare> | null>(
    null,
  );
  const [videoRatio, setVideoRatio] = useState(16 / 9);
  const [isSharing, setIsSharing] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [facingMode, setFacingMode] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  // 채널 연결 후 브라우저에서만 렌더링되므로 navigator를 바로 확인한다.
  const canShareScreen = Boolean(navigator.mediaDevices?.getDisplayMedia);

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
          setFacingMode(stream?.getVideoTracks()[0]?.getSettings().facingMode);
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

  /** 캡처를 요청하는 동안 버튼을 비활성화하고 실패를 화면에 표시한다. */
  async function runCapture(capture: () => Promise<unknown> | undefined) {
    setError(null);
    setIsStarting(true);
    try {
      await capture();
    } catch (value) {
      handleError(value);
    } finally {
      setIsStarting(false);
    }
  }

  function handleStartSharing(
    source: "screen" | "camera",
    cameraFacing?: CameraFacing,
  ) {
    void runCapture(() => screenShareRef.current?.start(source, cameraFacing));
  }

  function handleSwitchCamera() {
    void runCapture(() => screenShareRef.current?.switchCamera());
  }

  function handleVideoResize() {
    const { videoWidth, videoHeight } = videoRef.current ?? {};
    if (videoWidth && videoHeight) setVideoRatio(videoWidth / videoHeight);
  }

  function handleStopSharing() {
    setError(null);
    screenShareRef.current?.stop();
  }

  return (
    <div className="relative flex size-full items-center justify-center animate-in fade-in duration-300">
      {/* 공유 중에는 터치로 끄는 동안 커서가 끊기지 않게 하고 두 손가락 확대는 유지한다. */}
      <div
        id={HOST_SCREEN_STAGE_ID}
        className={`relative flex size-full items-center justify-center ${isSharing ? "touch-pinch-zoom bg-black" : "bg-stage-paper dark:bg-card"}`}
      >
        <video
          ref={videoRef}
          playsInline // 전체화면이 아닌 페이지 안에서 재생
          controls
          onLoadedMetadata={handleVideoResize}
          onResize={handleVideoResize}
          aria-label="호스트 공유 화면"
          className={`size-full object-contain ${isSharing ? "" : "hidden"}`}
        />
        {isSharing && (
          <SharedCursors cursorShare={cursorShare} ratio={videoRatio} />
        )}
        {!isSharing && (
          <div className="flex flex-col items-center gap-2 px-6 text-center break-keep text-muted-foreground">
            <MonitorX className="size-8" />
            <p className="text-base">
              {role === "host"
                ? `${canShareScreen ? "화면 또는 카메라" : "카메라"} 공유를 시작하면 여기에 표시됩니다.`
                : "호스트가 화면 또는 카메라 공유를 시작하면 여기에 표시됩니다."}
            </p>
          </div>
        )}
      </div>
      {role === "host" && (
        <div className="absolute top-3 right-3 flex gap-2 lg:top-5 lg:right-5">
          {isSharing ? (
            <>
              {/* 방향 정보가 없는 데스크톱 웹캠과 화면 공유에서는 전환 버튼을 표시하지 않는다. */}
              {facingMode && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isStarting}
                  onClick={handleSwitchCamera}
                >
                  <SwitchCamera />
                  {facingMode === "user" ? "후면으로 전환" : "전면으로 전환"}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={isStarting}
                onClick={handleStopSharing}
              >
                공유 중지
              </Button>
            </>
          ) : (
            <>
              {canShareScreen && (
                <Button
                  size="sm"
                  disabled={isStarting || !isReady}
                  onClick={() => handleStartSharing("screen")}
                >
                  화면 공유 시작
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={isStarting || !isReady}
                onClick={() => handleStartSharing("camera")}
                className="pointer-coarse:hidden"
              >
                카메라 공유 시작
              </Button>
              {/* 휴대폰과 태블릿에서는 공유 전에 카메라 방향을 선택한다. */}
              <Button
                variant="outline"
                size="sm"
                disabled={isStarting || !isReady}
                onClick={() => handleStartSharing("camera", "environment")}
                className="hidden pointer-coarse:inline-flex"
              >
                후면 카메라
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isStarting || !isReady}
                onClick={() => handleStartSharing("camera", "user")}
                className="hidden pointer-coarse:inline-flex"
              >
                전면 카메라
              </Button>
            </>
          )}
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="absolute inset-x-3 bottom-3 flex items-start gap-2 rounded-md lg:inset-x-5 lg:bottom-5 bg-background/90 px-4 py-3 text-base break-keep text-destructive"
        >
          <AlertTriangle className="mt-1 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
