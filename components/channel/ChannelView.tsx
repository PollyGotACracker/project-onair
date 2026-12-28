"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ConnectionBanner } from "@/components/channel/ConnectionStatus";
import { HostScreenPanel } from "@/components/channel/HostScreenPanel";
import {
  ParticipantsMain,
  ParticipantsSidebar,
} from "@/components/channel/ParticipantsPanel";
import { ChannelEnded } from "@/components/channel/ChannelEnded";
import {
  ChannelSkeleton,
  HostScreenSkeleton,
} from "@/components/channel/ChannelSkeleton";
import { ChannelTopBar } from "@/components/channel/ChannelTopBar";
import { TransferSidebar } from "@/components/channel/TransferRegion";
import { FileShareProvider } from "@/components/channel/FileShareProvider";
import { Button } from "@/components/ui/button";
import { createCursorShare } from "@/lib/cursor";
import { connectChannel, type ChannelSessionState } from "@/supabase/realtime";
import { useParticipantSession } from "@/utils/participant";
import { getChannelJoinPath, getChannelPath } from "@/utils/channel";
import type { ChatMessage } from "@/types/message";
import { getErrorMessage } from "@/utils/error";

interface ChannelViewProps {
  channelId: string;
}

export function ChannelView({ channelId }: ChannelViewProps) {
  const router = useRouter();
  const [channelState, setChannelState] = useState<ChannelSessionState>({
    connection: "connecting",
    participants: [],
    isEnded: false,
    error: null,
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const connectionRef = useRef<ReturnType<typeof connectChannel> | null>(null);
  const { resolved, session: participantSession } =
    useParticipantSession(channelId);
  const cursorShare = useMemo(
    () => participantSession && createCursorShare(participantSession),
    [participantSession],
  );

  useEffect(() => {
    // 참여자 세션이 없으면(예: 공유 링크로 직접 진입) join 페이지로 보낸다.
    if (resolved && !participantSession) {
      router.replace(getChannelJoinPath(channelId));
    }
  }, [resolved, participantSession, channelId, router]);

  useEffect(() => {
    if (!participantSession) return;
    let isActive = true;
    try {
      const connection = connectChannel(
        channelId,
        participantSession,
        (state) => {
          if (isActive) setChannelState(state);
        },
        (message) => {
          if (isActive) setMessages((previous) => [...previous, message]);
        },
      );
      connectionRef.current = connection;
      return () => {
        isActive = false;
        connectionRef.current = null;
        void connection.disconnect().catch(console.error);
      };
    } catch (error) {
      queueMicrotask(() => {
        if (!isActive) return;
        setChannelState({
          connection: "failed",
          participants: [],
          isEnded: false,
          error: getErrorMessage(error, "채널 연결에 실패했습니다."),
        });
      });
      return () => {
        isActive = false;
      };
    }
  }, [channelId, participantSession]);

  async function handleSendMessage(body: string) {
    await connectionRef.current?.sendMessage(body);
  }

  if (!participantSession || !cursorShare) {
    return <ChannelSkeleton />;
  }

  const role: "host" | "participant" = participantSession.isHost
    ? "host"
    : "participant";

  const participants = channelState.participants;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
  const shareUrl = `${siteUrl}${getChannelPath(channelId)}`;

  if (channelState.isEnded) {
    return <ChannelEnded />;
  }

  if (channelState.error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <p role="alert" className="text-sm text-destructive">
          {channelState.error}
        </p>
        <Button onClick={() => router.replace("/")}>홈으로 돌아가기</Button>
      </div>
    );
  }

  return (
    <FileShareProvider channelId={channelId} session={participantSession} isEnabled={channelState.connection !== "connecting"} cursorShare={cursorShare}>
      <div className="flex h-dvh flex-col overflow-hidden">
        <ChannelTopBar
          title={channelState.title}
          shareUrl={shareUrl}
          connection={channelState.connection}
          role={role}
        />
        <ConnectionBanner state={channelState.connection} />

        <div className="flex min-h-0 w-full flex-1">
          <TransferSidebar role={role} />
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1">
              {channelState.connection !== "connecting" ? (
                <HostScreenPanel
                  role={role}
                  channelId={channelId}
                  session={participantSession}
                  cursorShare={cursorShare}
                />
              ) : (
                <HostScreenSkeleton />
              )}
            </div>
            <ParticipantsMain
              participants={participants}
              messages={messages}
              onSendMessage={handleSendMessage}
            />
          </div>
          <ParticipantsSidebar
            participants={participants}
            messages={messages}
            onSendMessage={handleSendMessage}
          />
        </div>
      </div>
    </FileShareProvider>
  );
}
