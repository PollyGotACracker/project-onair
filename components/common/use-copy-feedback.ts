"use client";

import { useState } from "react";

const COPY_FEEDBACK_MS = 1600;

/**
 * 클립보드 복사 함수와 복사 직후 표시 여부를 반환하는 Hook.
 * 복사에 실패하면 표시를 바꾸지 않으며, 사용자가 직접 선택해 복사할 수 있다.
 */
export function useCopyFeedback(value: string) {
  const [isCopied, setIsCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), COPY_FEEDBACK_MS);
    } catch {}
  }

  return { isCopied, copy };
}
