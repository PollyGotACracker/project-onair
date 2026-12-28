interface CursorIconProps {
  className?: string;
}

/** 화면을 함께 보는 참여자의 위치를 나타내는 V자 모양 커서 아이콘 */
export function CursorIcon({ className }: CursorIconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path
        d="M2.6 2.6 21.4 9.4 12.6 12.6 9.4 21.4Z"
        fill="currentColor"
        stroke="#fff"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
