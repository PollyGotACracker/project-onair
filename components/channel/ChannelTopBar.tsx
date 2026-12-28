import { Wordmark } from "@/components/layouts/Wordmark";
import { ThemeToggle } from "@/components/layouts/ThemeToggle";
import { ConnectionPill } from "@/components/channel/ConnectionStatus";
import { LeaveButton } from "@/components/channel/LeaveButton";
import { ChannelMobileMenu } from "@/components/channel/ChannelMobileMenu";
import { ShareDialog } from "@/components/channel/ShareDialog";
import type { ConnectionState } from "@/types/channel";

interface ChannelTopBarProps {
  title?: string;
  shareUrl: string;
  connection: ConnectionState;
  role: "host" | "participant";
}

export function ChannelTopBar({
  title,
  shareUrl,
  connection,
  role,
}: ChannelTopBarProps) {
  return (
    <header className="dark flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-stage-wall px-4 text-foreground sm:px-6 lg:h-16">
      <div className="flex min-w-0 items-center gap-4">
        <Wordmark className="shrink-0 text-lg lg:text-xl" />
        {title && <span className="truncate border-l border-foreground/35 pl-4 text-muted-foreground">{title}</span>}
      </div>
      <div className="flex items-center gap-1.5 sm:gap-2">
        <div className="hidden items-center gap-1.5 sm:gap-2 lg:flex">
          <ConnectionPill state={connection} />
          <ShareDialog shareUrl={shareUrl} />
          <ThemeToggle />
        </div>
        <ChannelMobileMenu
          connection={connection}
          shareUrl={shareUrl}
          role={role}
        />
        <LeaveButton />
      </div>
    </header>
  );
}
