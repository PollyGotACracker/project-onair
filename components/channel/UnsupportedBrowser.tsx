"use client";

import { TriangleAlert } from "lucide-react";
import { NoticeCard } from "@/components/common/NoticeCard";
import { Button } from "@/components/ui/button";
import { SERVICE_NAME } from "@/lib/service";

export function UnsupportedBrowser() {
  return (
    <NoticeCard
      icon={TriangleAlert}
      title="이 브라우저는 지원하지 않습니다"
      description={
        <>
          {SERVICE_NAME} 이용에는 WebRTC가 필요합니다. 최신 버전의 Chrome, Edge,
          Firefox, Safari로 다시 시도해 주세요.
        </>
      }
    >
      <Button
        variant="outline"
        className="w-full"
        onClick={() => location.reload()}
      >
        다시 시도
      </Button>
    </NoticeCard>
  );
}
