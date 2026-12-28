interface ServiceIconProps {
  className?: string;
}

/** 접힌 종이와 화면 외곽선으로 구성된 서비스 아이콘 */
export function ServiceIcon({ className }: ServiceIconProps) {
  return (
    <svg viewBox="-1 -16 31.2 37.2" aria-hidden className={className}>
      <path d="M0-15H13L20-8V11H0Z" className="fill-stage-accent-bright" />
      <path
        d="M8-5H29V20H8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
      />
    </svg>
  );
}
