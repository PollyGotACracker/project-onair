"use client";

import { Share2 } from "lucide-react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { CopyButton } from "@/components/common/CopyButton";
import { ChannelCode } from "@/components/channel/ChannelCode";
import { QrSlot } from "@/components/channel/QrSlot";
import { SERVICE_NAME } from "@/lib/service";

interface ShareDialogProps {
  shareUrl: string;
}

export function ShareDialog({ shareUrl }: ShareDialogProps) {
  const { channelId } = useParams<{ channelId: string }>();
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  async function handleShare() {
    try {
      await navigator.share({ title: `${SERVICE_NAME} 채널`, url: shareUrl });
    } catch {
      // 무시: 공유 시트를 닫은 경우이며 링크 복사로 대신할 수 있음
    }
  }

  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="outline" size="sm" className="gap-1.5" />}
      >
        <Share2 className="size-3.5" />
        <span className="hidden sm:inline">공유</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>채널 공유</DialogTitle>
          <DialogDescription>
            링크가 있는 사람은 채널이 열려 있는 동안
            <br />
            언제든 참여할 수 있습니다.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between">
          <span className="text-base text-muted-foreground">채널 코드</span>
          <ChannelCode code={channelId.toUpperCase()} />
        </div>

        <div className="flex gap-2">
          <Input readOnly value={shareUrl} className="font-mono text-sm" />
          <CopyButton value={shareUrl} className="h-8" />
        </div>

        {canShare && (
          <Button
            type="button"
            variant="outline"
            className="w-full gap-1.5"
            onClick={handleShare}
          >
            <Share2 className="size-3.5" />
            공유하기
          </Button>
        )}

        <Separator />

        <div className="flex justify-center py-1">
          <QrSlot value={shareUrl} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
