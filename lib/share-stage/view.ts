/** 스크린에 표시하는 단계. 배열 순서는 화면을 이동하는 방향의 기준이다. */
export const STAGE_STEPS = ["main", "title", "identity"] as const;

/** 메인, 채널 이름 입력, 닉네임 입력 단계를 나타내는 타입. */
export type StageStep = (typeof STAGE_STEPS)[number];

/** 스크린에 표시할 단계와 입력 내용을 나타내는 타입. */
export interface StageView {
  step: StageStep;
  isHost: boolean;
  /** 생성과 입장 단계의 스크린 제목. */
  heading: string;
  /** 생성과 입장 단계의 스크린 제목 아래에 표시하는 안내 문구. */
  description: string;
  title: string;
  nickname: string;
  avatarIndex: number;
}

/** 다음 단계로 이동하면 1, 이전 단계로 돌아가면 -1을 반환하는 함수. */
export function getStepDirection(from: StageView, to: StageView): 1 | -1 {
  return STAGE_STEPS.indexOf(to.step) < STAGE_STEPS.indexOf(from.step) ? -1 : 1;
}
