import { Skeleton } from "@/components/ui/skeleton";

const PARTICIPANT_ROW_COUNT = 3;

/** 채널 연결 중 화면 공유 영역에 표시되는 스켈레톤. */
export function HostScreenSkeleton() {
  return (
    <div className="flex size-full items-center justify-center">
      <Skeleton className="aspect-video h-full max-w-full rounded-lg" />
    </div>
  );
}

function ParticipantsSkeleton() {
  return (
    <>
      <div className="flex items-center gap-2 border-b border-border p-2">
        <Skeleton className="h-8 flex-1 rounded-lg" />
        <Skeleton className="size-7" />
      </div>
      <div className="space-y-0.5 p-1">
        {Array.from({ length: PARTICIPANT_ROW_COUNT }, (_, index) => (
          <div key={index} className="flex items-center gap-2.5 px-2 py-1.5">
            <Skeleton className="size-7 rounded-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </>
  );
}

/** 채널 화면과 같은 배치로 표시되는 전체 페이지 스켈레톤. */
export function ChannelSkeleton() {
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4 sm:px-6">
        <Skeleton className="h-6 w-24" />
        <div className="flex gap-2">
          <Skeleton className="size-8" />
          <Skeleton className="size-8" />
        </div>
      </div>
      <div className="flex min-h-0 w-full flex-1">
        <div className="hidden w-72 shrink-0 flex-col gap-4 border-r border-border p-4 lg:flex">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="w-full flex-1" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <HostScreenSkeleton />
          </div>
          <div className="min-h-0 flex-1 lg:hidden">
            <ParticipantsSkeleton />
          </div>
        </div>
        <div className="hidden w-72 shrink-0 border-l border-border lg:block">
          <ParticipantsSkeleton />
        </div>
      </div>
    </div>
  );
}
