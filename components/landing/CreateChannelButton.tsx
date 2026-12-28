"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StageButton } from "@/components/stage/StageButton";
import { generateChannelCode } from "@/supabase/realtime";
import { getChannelJoinPath } from "@/utils/channel";

export function CreateChannelButton() {
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);

  function handleCreateChannel() {
    setIsCreating(true);
    const code = generateChannelCode();
    router.push(getChannelJoinPath(code, { asHost: true }));
  }

  return (
    <StageButton
      onClick={handleCreateChannel}
      isLoading={isCreating}
      className="text-[1.375rem] max-lg:text-[1.1875rem]"
    >
      채널 만들기
    </StageButton>
  );
}
