"use client";

import { Check, Copy } from "lucide-react";
import { useCopyFeedback } from "@/components/common/use-copy-feedback";
import { cn } from "@/utils/utils";

interface ChannelCodeProps {
  code: string;
  className?: string;
}

export function ChannelCode({ code, className }: ChannelCodeProps) {
  const { isCopied, copy } = useCopyFeedback(code);

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`채널 코드 ${code} 복사`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-1 font-mono text-base tracking-widest uppercase transition-colors hover:bg-muted",
        className,
      )}
    >
      {code}
      {isCopied ? (
        <Check className="size-3.5 text-status-online" />
      ) : (
        <Copy className="size-3.5 text-muted-foreground" />
      )}
    </button>
  );
}
