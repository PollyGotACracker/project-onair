import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/utils/utils";

const TONE_CLASS = {
  error: { circle: "bg-destructive/10", icon: "text-destructive" },
  neutral: { circle: "bg-muted", icon: "text-muted-foreground" },
};

interface NoticeCardProps {
  icon: LucideIcon;
  tone?: keyof typeof TONE_CLASS;
  title: string;
  description: ReactNode;
  actionsClassName?: string;
  children: ReactNode;
}

/** 화면 중앙에 아이콘, 제목, 설명, 동작 버튼을 표시하는 안내 카드. */
export function NoticeCard({
  icon: Icon,
  tone = "error",
  title,
  description,
  actionsClassName,
  children,
}: NoticeCardProps) {
  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm text-center">
        <CardHeader className="flex flex-col items-center gap-2">
          <div
            className={cn(
              "flex size-11 items-center justify-center rounded-full",
              TONE_CLASS[tone].circle,
            )}
          >
            <Icon className={cn("size-5", TONE_CLASS[tone].icon)} />
          </div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className={actionsClassName}>{children}</CardContent>
      </Card>
    </div>
  );
}
