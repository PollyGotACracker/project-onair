"use client";

import { WifiOff } from "lucide-react";
import Link from "next/link";
import { NoticeCard } from "@/components/common/NoticeCard";
import { Button, buttonVariants } from "@/components/ui/button";

export default function ChannelError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <NoticeCard
      icon={WifiOff}
      title="채널 연결이 끊어졌습니다"
      description="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
      actionsClassName="flex gap-2"
    >
      <Button variant="outline" className="flex-1" onClick={reset}>
        다시 시도
      </Button>
      <Link
        href="/"
        className={buttonVariants({ className: "flex-1 bg-primary-gradient" })}
      >
        홈으로
      </Link>
    </NoticeCard>
  );
}
