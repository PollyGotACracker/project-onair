"use client";

import { SendHorizontal } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_CHAT_LENGTH } from "@/supabase/realtime";

interface ChatComposerProps {
  onSendMessage: (body: string) => Promise<void>;
}

export function ChatComposer({ onSendMessage }: ChatComposerProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = value.trim();
    if (!body) return;
    setError(null);
    setValue("");
    try {
      await onSendMessage(body);
    } catch {
      setError("메시지를 전송하지 못했습니다. 다시 시도해 주세요.");
      setValue((current) => current || body);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-wrap items-center gap-1.5 border-t border-border p-2"
    >
      {error && (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      )}
      <Input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="메시지를 입력하세요"
        aria-label="채팅 메시지 입력"
        maxLength={MAX_CHAT_LENGTH}
        className="h-10 flex-1 md:text-base"
      />
      <Button
        type="submit"
        size="icon"
        className="size-10"
        aria-label="전송"
        disabled={!value.trim()}
      >
        <SendHorizontal className="size-4" />
      </Button>
    </form>
  );
}
