"use client";

import { useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChatMessageRow } from "@/components/channel/ChatMessageRow";
import type { ChatMessage } from "@/types/message";

export function ChatMessageList({ messages }: { messages: ChatMessage[] }) {
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  return (
    <ScrollArea className="min-h-0 flex-1">
      <ul ref={listRef} className="space-y-2 p-2">
        {messages.map((message) => (
          <ChatMessageRow key={message.id} message={message} />
        ))}
      </ul>
    </ScrollArea>
  );
}
