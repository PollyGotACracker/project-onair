import { CROWN_ICON } from "@/lib/share-stage/icons";

interface CrownIconProps {
  className?: string;
}

/** 호스트를 나타내는 왕관 아이콘 */
export function CrownIcon({ className }: CrownIconProps) {
  return (
    <svg
      viewBox={`0 0 ${CROWN_ICON.width} ${CROWN_ICON.height}`}
      fill="currentColor"
      aria-hidden
      className={className}
    >
      <path d={CROWN_ICON.path} />
    </svg>
  );
}
