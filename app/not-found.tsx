import { Compass } from "lucide-react";
import Link from "next/link";
import { NoticeCard } from "@/components/common/NoticeCard";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <NoticeCard
      icon={Compass}
      tone="neutral"
      title="이 페이지를 찾을 수 없습니다"
      description="주소가 잘못되었거나 채널이 이미 닫혔을 수 있습니다."
    >
      <Link
        href="/"
        className={buttonVariants({ className: "w-full bg-primary-gradient" })}
      >
        홈으로 돌아가기
      </Link>
    </NoticeCard>
  );
}
