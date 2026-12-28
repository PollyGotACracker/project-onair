/** 메인 스크린에 표시하는 문구. 배열의 한 항목이 한 줄이다. */
export const STAGE_HEADLINE = ["링크를 생성하고", "공유 공간에서 소통하세요"];

/** 메인 문구에서 호스트 커서가 선택하는 부분. */
export const STAGE_SELECTED_TEXT = "공유 공간에서";

/** 메인 화면의 예시 호스트 닉네임. */
export const STAGE_HOST_NAME = "A";

/** 메인 화면의 예시 게스트 닉네임. */
export const STAGE_GUEST_NAME = "B";

/** 메인 화면의 예시 활동이 반복되는 주기(초). */
export const STAGE_LOOP_SECONDS = 24;

/** 메인 화면에 표시하는 파일 종류. */
export type StageFileKind = "document" | "image" | "video";

/** 메인 화면에 표시하는 예시 파일 타입. */
export interface StageFile {
  name: string;
  kind: StageFileKind;
  /** 전송을 시작하는 시각(초). 음수면 처음부터 전송이 끝난 파일이다. */
  startsAt: number;
  /** 전송에 걸리는 시간(초). */
  duration: number;
}

/** 메인 화면의 예시 파일 목록. */
export const STAGE_FILES: StageFile[] = [
  { name: "문서", kind: "document", startsAt: -9, duration: 1 },
  { name: "이미지", kind: "image", startsAt: 6.8, duration: 4 },
  { name: "영상", kind: "video", startsAt: 12.4, duration: 7 },
];

/** 메인 화면에 표시하는 예시 채팅 메시지 타입. */
export interface StageMessage {
  /** 메시지가 표시되는 시각(초). */
  sentAt: number;
  /** 보낸 사람의 닉네임. 값이 없으면 본인이 보낸 메시지이다. */
  sender?: string;
  body: string;
}

/** 메인 화면의 예시 채팅 목록. */
export const STAGE_MESSAGES: StageMessage[] = [
  { sentAt: 0, sender: STAGE_GUEST_NAME, body: "안녕하세요" },
  { sentAt: 3.3, sender: STAGE_HOST_NAME, body: "화면 잘 보이세요?" },
  { sentAt: 4.7, body: "네, 잘 보여요" },
  { sentAt: 6, sender: STAGE_HOST_NAME, body: "이미지도 올릴게요" },
  { sentAt: 11.9, body: "받았어요" },
];
