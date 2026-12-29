"use client";

import { Check, Copy } from "lucide-react";
import { useCopyFeedback } from "@/components/common/use-copy-feedback";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/utils";

interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
}

export function CopyButton({
  value,
  label = "복사",
  className,
}: CopyButtonProps) {
  const { isCopied, copy } = useCopyFeedback(value);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={copy}
      className={cn("gap-1.5 transition-colors", className)}
    >
      {isCopied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      <span className="relative inline-grid">
        <span className="invisible whitespace-nowrap">
          {label.length >= "복사됨".length ? label : "복사됨"}
        </span>
        <span aria-live="polite" className="absolute inset-0">
          {isCopied ? "복사됨" : label}
        </span>
      </span>
    </Button>
  );
}
