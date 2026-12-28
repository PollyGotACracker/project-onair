import { ArrowRight, Loader2 } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/utils";

interface StageButtonProps extends ComponentProps<typeof Button> {
  isLoading?: boolean;
  hasArrow?: boolean;
}

/** 다음 단계로 이동하는 주요 버튼 */
export function StageButton({
  isLoading = false,
  hasArrow = false,
  className,
  children,
  ...props
}: StageButtonProps) {
  return (
    <Button
      disabled={isLoading}
      className={cn(
        "h-[clamp(50px,6.2svh,58px)] w-full gap-2 rounded-[10px] border-0 bg-stage-ink text-[length:var(--text-stage-control)] font-semibold text-stage-on-ink outline-offset-3 outline-stage-ink hover:bg-stage-ink focus-visible:ring-0 focus-visible:outline-2 disabled:opacity-70",
        className,
      )}
      {...props}
    >
      {children}
      {isLoading ? (
        <Loader2 className="size-[19px] animate-spin" />
      ) : (
        hasArrow && <ArrowRight className="size-[19px]" />
      )}
    </Button>
  );
}
