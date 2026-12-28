import { Shuffle } from "lucide-react";
import { CrownIcon } from "@/components/common/CrownIcon";
import {
  AVATAR_ICONS,
  getRandomAvatarIndex,
} from "@/components/common/ParticipantAvatar";

interface StageAvatarButtonProps {
  avatarIndex: number;
  isHost: boolean;
  onAvatarIndexChange: (index: number) => void;
}

/** 스크린 위에 표시하는 랜덤 아바타 버튼. 위치와 크기는 무대의 CSS 변수를 따른다. */
export function StageAvatarButton({
  avatarIndex,
  isHost,
  onAvatarIndexChange,
}: StageAvatarButtonProps) {
  const AvatarIcon = AVATAR_ICONS[avatarIndex % AVATAR_ICONS.length];

  return (
    <button
      type="button"
      aria-label={`${isHost ? "호스트 아바타, " : ""}랜덤 아바타로 변경`}
      onClick={() => onAvatarIndexChange(getRandomAvatarIndex(avatarIndex))}
      className="absolute top-0 left-0 z-10 flex size-(--avatar-size) translate-x-(--avatar-x) translate-y-(--avatar-y) items-center justify-center rounded-full bg-stage-print text-stage-on-wall outline-offset-3 outline-stage-accent [visibility:var(--avatar-visibility,hidden)] focus-visible:outline-2"
    >
      <AvatarIcon className="size-[44%]" strokeWidth={1.7} />
      {isHost && (
        <CrownIcon className="absolute bottom-[97%] left-1/2 w-[46%] -translate-x-1/2 text-stage-accent" />
      )}
      <span className="absolute -right-[2%] -bottom-[2%] flex size-[32%] items-center justify-center rounded-full border-2 border-stage-paper bg-stage-accent text-white lg:border-3">
        <Shuffle className="size-1/2" strokeWidth={2.4} />
      </span>
    </button>
  );
}
