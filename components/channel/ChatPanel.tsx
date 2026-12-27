import { ChatComposer } from "@/components/channel/ChatComposer";
import { ChatMessageList } from "@/components/channel/ChatMessageList";
import type { ChatMessage } from "@/types/message";

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (body: string) => Promise<void>;
}

export function ChatPanel({ messages, onSendMessage }: ChatPanelProps) {
  return (
    <div className="flex h-full flex-col">
      <ChatMessageList messages={messages} />
      <ChatComposer onSendMessage={onSendMessage} />
    </div>
  );
}
