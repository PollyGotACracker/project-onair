import { Skeleton } from "@/components/ui/skeleton";

const PARTICIPANT_ROW_COUNT = 3;

/** 채널 연결 중 화면 공유 영역에 표시되는 스켈레톤. */
export function HostScreenSkeleton() {
  return (
    <div className="flex size-full flex-col items-center justify-center gap-2 bg-stage-paper px-6 dark:bg-card">
      <Skeleton className="size-8" />
      <Skeleton className="h-6 w-80 max-w-full" />
    </div>
  );
}

function ParticipantsSkeleton() {
  return (
    <>
      <div className="flex items-center gap-2 p-2 pb-0">
        <Skeleton className="h-9 flex-1 rounded-lg" />
        <Skeleton className="size-9 rounded-lg" />
      </div>
      <div className="space-y-0.5 px-1 py-1.5">
        {Array.from({ length: PARTICIPANT_ROW_COUNT }, (_, index) => (
          <div key={index} className="flex items-center gap-2.5 px-2 py-1.5">
            <Skeleton className="size-8 rounded-full" />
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
      <div className="dark flex h-14 shrink-0 items-center justify-between border-b border-border bg-stage-wall px-4 sm:px-6 lg:h-16">
        <Skeleton className="h-7 w-24" />
        <div className="flex gap-2">
          <Skeleton className="size-8" />
          <Skeleton className="size-8" />
        </div>
      </div>
      <div className="flex min-h-0 w-full flex-1">
        <div className="dark hidden w-80 shrink-0 flex-col bg-stage-wall gap-3 border-r border-border px-4 pt-2 pb-4 lg:flex">
          <Skeleton className="my-1 h-7 w-24" />
          <Skeleton className="h-58 w-full rounded-lg" />
          <Skeleton className="w-full flex-1 rounded-xl" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <HostScreenSkeleton />
          </div>
          <div className="dark min-h-0 flex-1 bg-stage-wall lg:hidden">
            <ParticipantsSkeleton />
          </div>
        </div>
        <div className="dark hidden w-80 shrink-0 border-l border-border bg-stage-wall lg:block">
          <ParticipantsSkeleton />
        </div>
      </div>
    </div>
  );
}
