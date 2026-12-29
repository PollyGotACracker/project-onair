"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { NoticeCard } from "@/components/common/NoticeCard";
import { Button, buttonVariants } from "@/components/ui/button";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <NoticeCard
      icon={TriangleAlert}
      title="문제가 발생했습니다"
      description="일시적인 오류일 수 있습니다. 다시 시도해 주세요."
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
