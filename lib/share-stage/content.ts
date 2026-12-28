/** 메인 스크린에 표시하는 문구. 배열의 한 항목이 한 줄이다. */
export const STAGE_HEADLINE = ["실시간", "공유 공간"];

/** 메인 문구에서 호스트 커서가 선택하는 부분. */
export const STAGE_SELECTED_TEXT = "공유 공간";

/** 메인 화면의 예시 호스트 닉네임. */
export const STAGE_HOST_NAME = "A";

/** 메인 화면의 예시 게스트 닉네임. */
export const STAGE_GUEST_NAME = "B";

/** 메인 화면의 예시 활동이 반복되는 주기(초). */
export const STAGE_LOOP_SECONDS = 24;

/** 메인 화면에 표시하는 파일 종류. */
export type StageFileKind = "document" | "image" | "video" | "archive";

/** 메인 화면에 표시하는 예시 파일 타입. */
export interface StageFile {
  name: string;
  kind: StageFileKind;
  /** 전송을 시작하는 시각(초). 음수면 처음부터 전송이 끝난 파일이다. */
  startsAt: number;
  /** 전송에 걸리는 시간(초). */
  duration: number;
}

/** 메인 화면의 파일 목록 제목. */
export const STAGE_FILES_TITLE = "공유 파일";

/** 메인 화면의 예시 파일 목록. */
export const STAGE_FILES: StageFile[] = [
  { name: "doc.pdf", kind: "document", startsAt: -9, duration: 1 },
  { name: "image.png", kind: "image", startsAt: 6.8, duration: 4 },
  { name: "video.mp4", kind: "video", startsAt: 11, duration: 5 },
  { name: "files.zip", kind: "archive", startsAt: 16.5, duration: 5 },
];

/** 메인 화면에 표시하는 예시 채팅 메시지 타입. */
export interface StageMessage {
  /** 메시지가 표시되는 시각(초). */
  sentAt: number;
  /** 보낸 사람의 닉네임. 값이 없으면 본인이 보낸 메시지이다. */
  sender?: string;
  body: string;
}

/** 메인 화면의 예시 채팅이 반복되는 주기(초). */
export const STAGE_CHAT_SECONDS = 240;

/** 메인 화면의 채팅 입력칸에 표시하는 안내 문구. */
export const STAGE_CHAT_PLACEHOLDER = "메시지를 입력하세요";

/** 메인 화면의 예시 채팅 목록. */
export const STAGE_MESSAGES: StageMessage[] = [
  { sentAt: 0, sender: STAGE_HOST_NAME, body: "안녕하세요" },
  { sentAt: 10, body: "안녕하세요" },
  { sentAt: 20, sender: STAGE_HOST_NAME, body: "화면 잘 보이세요?" },
  { sentAt: 29.6, body: "네, 잘 보여요" },
  { sentAt: 38, sender: STAGE_HOST_NAME, body: "이미지도 올릴게요" },
  { sentAt: 57, body: "받았어요" },
  { sentAt: 65, sender: STAGE_HOST_NAME, body: "영상도 올릴게요" },
  { sentAt: 77, body: "문서부터 볼게요" },
  { sentAt: 87, sender: STAGE_HOST_NAME, body: "네, 보고 계세요" },
  { sentAt: 100, body: "영상도 받았어요" },
  { sentAt: 110, sender: STAGE_HOST_NAME, body: "어떠세요?" },
  { sentAt: 120, body: "색감이 좋아요" },
  { sentAt: 130, sender: STAGE_HOST_NAME, body: "수정본 보낼게요" },
  { sentAt: 142, body: "네, 기다릴게요" },
  { sentAt: 157, sender: STAGE_HOST_NAME, body: "확인해 주세요" },
  { sentAt: 169, body: "훨씬 좋네요" },
  { sentAt: 179, sender: STAGE_HOST_NAME, body: "글자도 키웠어요" },
  { sentAt: 191, body: "잘 보여요" },
  { sentAt: 201, sender: STAGE_HOST_NAME, body: "이걸로 할까요?" },
  { sentAt: 212, body: "네, 좋아요" },
  { sentAt: 223, sender: STAGE_HOST_NAME, body: "감사합니다" },
];
