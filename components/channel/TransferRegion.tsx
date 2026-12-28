import { Card, CardContent } from "@/components/ui/card";
import { HostDropzone } from "@/components/channel/HostDropzone";
import { HostFileList } from "@/components/channel/HostFileList";
import { HostFilePickerButton } from "@/components/channel/HostFilePickerButton";
import { IncomingFileList } from "@/components/channel/IncomingFileList";
import { useFileShare } from "@/components/channel/FileShareProvider";

interface TransferRegionProps {
  role: "host" | "participant";
}

export function TransferContent({ role }: TransferRegionProps) {
  const { error, isReady } = useFileShare();
  return (
    <div className="flex grow flex-col gap-3 px-4 pt-2 pb-4">
      <div className="flex h-9 shrink-0 items-center justify-between">
        <h2 className="text-lg font-semibold">공유 파일</h2>
        {role === "host" && <HostFilePickerButton className="lg:hidden" />}
      </div>
      {role === "host" && <HostDropzone className="hidden lg:flex" />}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Card className="min-h-0 flex-1 py-0 animate-in fade-in duration-300">
        <CardContent className="min-h-0 flex-1 p-0">
          {role === "host" ? <HostFileList /> : <IncomingFileList />}
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        {isReady ? "파일당 50 MiB · 총 보관 100 MiB" : "파일 공유 연결 중…"}
      </p>
    </div>
  );
}

export function TransferSidebar({ role }: TransferRegionProps) {
  return (
    <aside className="dark bg-stage-wall text-foreground hidden w-80 shrink-0 flex-col overflow-y-auto border-r border-border lg:flex">
      <TransferContent role={role} />
    </aside>
  );
}
