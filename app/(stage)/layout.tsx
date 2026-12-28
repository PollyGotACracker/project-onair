import { ShareStageLayout } from "@/components/stage/ShareStageLayout";

/** 메인과 채널 생성 및 입장 화면이 같은 무대를 유지하는 레이아웃 */
export default function StageLayout({ children }: { children: React.ReactNode }) {
  return <ShareStageLayout>{children}</ShareStageLayout>;
}
