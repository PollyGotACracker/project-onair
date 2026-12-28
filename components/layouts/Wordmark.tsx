import { ServiceIcon } from "@/components/common/ServiceIcon";
import { SERVICE_NAME } from "@/lib/service";
import { cn } from "@/utils/utils";

interface WordmarkProps {
  className?: string;
}

export function Wordmark({ className }: WordmarkProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-xl font-semibold tracking-tight",
        className,
      )}
    >
      <ServiceIcon className="h-[1.4em] w-auto" />
      {SERVICE_NAME}
    </span>
  );
}
