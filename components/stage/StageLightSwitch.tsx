import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/utils/utils";

/** 벽조명을 켜고 끄는 스위치. 켜면 라이트, 끄면 다크 테마를 적용한다. */
export function StageLightSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const isOn = resolvedTheme !== "dark";
  const ThemeIcon = isOn ? Sun : Moon;

  return (
    <button
      type="button"
      role="switch"
      aria-label="라이트 테마"
      aria-checked={isOn}
      onClick={() => setTheme(isOn ? "dark" : "light")}
      className="relative flex size-8 rounded-[6px] bg-linear-to-b from-[#4b484d] to-[#312e33] p-[3px] shadow-[0_2px_4px_rgb(0_0_0/0.5),inset_0_1px_0_rgb(255_255_255/0.14)] outline-offset-3 outline-stage-on-wall after:absolute after:-inset-1.5 focus-visible:outline-2"
    >
      <span
        className={cn(
          "flex flex-1 items-center justify-center rounded-[4px] from-[#1f1d21] to-[#454147] transition-colors",
          isOn
            ? "bg-linear-to-b text-[#ffe9c9]"
            : "bg-linear-to-b text-[#c4efff]",
        )}
      >
        <ThemeIcon className="size-[17px]" strokeWidth={2} />
      </span>
    </button>
  );
}
