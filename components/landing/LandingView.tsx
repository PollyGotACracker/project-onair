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
        <span className="font-normal">
          서버 저장 없이 화면을 보고 <br className="lg:hidden" />
          대화하며 파일을 전달하세요.
        </span>
      }
    >
      <CreateChannelButton />
      <p className="my-[clamp(6px,1svh,10px)] text-stage-label font-medium">
        또는
      </p>
      <JoinChannelForm />
    </StagePanel>
  );
}
