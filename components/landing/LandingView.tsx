"use client";

import { CreateChannelButton } from "@/components/landing/CreateChannelButton";
import { JoinChannelForm } from "@/components/landing/JoinChannelForm";
import {
  useStageView,
  type StageViewInput,
} from "@/components/stage/ShareStageLayout";
import { StagePanel } from "@/components/stage/StagePanel";
import { STAGE_HEADLINE } from "@/lib/share-stage/content";

const MAIN_VIEW: StageViewInput = { step: "main" };

export function LandingView() {
  useStageView(MAIN_VIEW);

  return (
    <StagePanel
      heading={STAGE_HEADLINE.join(" ")}
      description={
        <span className="text-stage-label font-normal opacity-75">
          가입 없이 화면과 파일을 공유하고 대화할 수 있습니다.
        </span>
      }
    >
      <CreateChannelButton />
      <div className="mt-[clamp(22px,3.2svh,30px)]">
        <JoinChannelForm />
      </div>
    </StagePanel>
  );
}
