import { memo, useEffect, useState } from "react";
import { CrownIcon } from "@/components/common/CrownIcon";
import { ParticipantAvatar } from "@/components/common/ParticipantAvatar";
import { cn } from "@/utils/utils";
import type { ChatMessage } from "@/types/message";

const TIME_FORMATTER = new Intl.DateTimeFormat("ko-KR", {
  hour: "2-digit",
  minute: "2-digit",
});

/** 이미 화면에 표시한 메시지의 id. 목록을 다시 열 때 애니메이션을 생략하는 데 사용한다. */
const SHOWN_MESSAGE_IDS = new Set<string>();

interface ChatMessageRowProps {
  message: ChatMessage;
}

export const ChatMessageRow = memo(function ChatMessageRow({
  message,
}: ChatMessageRowProps) {
  const [isNew] = useState(() => !SHOWN_MESSAGE_IDS.has(message.id));
  useEffect(() => {
    SHOWN_MESSAGE_IDS.add(message.id);
  }, [message.id]);

  return (
    <li
      className={cn(
        "flex items-center gap-2",
        isNew &&
          "animate-in fade-in slide-in-from-bottom-2 duration-200 motion-reduce:animate-none",
        message.isSelf && "flex-row-reverse",
      )}
    >
      {!message.isSelf && (
        <div className="relative shrink-0">
          {message.isHost && (
            <CrownIcon className="absolute bottom-full left-1/2 mb-0.5 w-4 -translate-x-1/2 text-primary" />
          )}
          <ParticipantAvatar
            nickname={message.nickname}
            avatarIndex={message.avatarIndex}
            className="size-8"
          />
        </div>
      )}
      <div
        className={cn(
          "flex max-w-[80%] flex-col gap-0.5",
          message.isSelf && "items-end",
        )}
      >
        {!message.isSelf && (
          <span className="px-0.5 text-sm text-muted-foreground">
            {message.nickname}
            {message.isHost && <span className="sr-only"> (호스트)</span>}
          </span>
        )}
        <div
          className={cn(
            "rounded-lg px-3 py-2 text-base break-words",
            message.isSelf
              ? "bg-stage-accent text-white"
              : "bg-muted text-foreground",
          )}
        >
          {message.body}
        </div>
        <span className="px-0.5 text-xs text-muted-foreground">
          {TIME_FORMATTER.format(message.sentAt)}
        </span>
      </div>
    </li>
  );
});
