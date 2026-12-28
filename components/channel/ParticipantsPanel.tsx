"use client";

import { Maximize } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsIndicator,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { ChatPanel } from "@/components/channel/ChatPanel";
import { HOST_SCREEN_STAGE_ID } from "@/components/channel/HostScreenPanel";
import { ParticipantList } from "@/components/channel/ParticipantList";
import type { ChatMessage } from "@/types/message";
import type { Participant } from "@/types/participant";

interface ParticipantsProps {
  participants: Participant[];
  messages: ChatMessage[];
  onSendMessage: (body: string) => Promise<void>;
}

function handleFullscreen() {
  document.getElementById(HOST_SCREEN_STAGE_ID)?.requestFullscreen();
}

function ParticipantsTabs({
  participants,
  messages,
  onSendMessage,
}: ParticipantsProps) {
  return (
    <Tabs defaultValue="participants" className="min-h-0 flex-1 gap-0">
      <div className="flex items-center gap-2 p-2 pb-0">
        <TabsList className="flex-1 p-0 group-data-horizontal/tabs:h-9">
          <TabsTrigger value="participants" className="gap-1.5">
            참여자
            <Badge variant="secondary">{participants.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="chat">채팅</TabsTrigger>
          <TabsIndicator />
        </TabsList>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="전체 화면 보기"
          onClick={handleFullscreen}
        >
          <Maximize className="size-3.5" />
        </Button>
      </div>
      <TabsContent value="participants" className="overflow-hidden">
        <ParticipantList participants={participants} />
      </TabsContent>
      <TabsContent value="chat" className="overflow-hidden">
        <ChatPanel messages={messages} onSendMessage={onSendMessage} />
      </TabsContent>
    </Tabs>
  );
}

/**
 * 모바일에서 화면 공유 영역 아래에 표시되는 참여자/채팅 영역.
 * 데스크톱에서는 {@link ParticipantsSidebar}가 대신한다.
 */
export function ParticipantsMain({
  participants,
  messages,
  onSendMessage,
}: ParticipantsProps) {
  return (
    <div className="dark bg-stage-wall text-foreground flex min-h-0 flex-1 flex-col lg:hidden">
      <ParticipantsTabs
        participants={participants}
        messages={messages}
        onSendMessage={onSendMessage}
      />
    </div>
  );
}

/** 데스크톱에서 우측에 고정되는 참여자/채팅 사이드바. */
export function ParticipantsSidebar({
  participants,
  messages,
  onSendMessage,
}: ParticipantsProps) {
  return (
    <aside className="dark bg-stage-wall text-foreground hidden w-80 shrink-0 flex-col overflow-y-auto border-l border-border lg:flex">
      <ParticipantsTabs
        participants={participants}
        messages={messages}
        onSendMessage={onSendMessage}
      />
    </aside>
  );
}
