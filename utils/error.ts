/** 브라우저가 영어로 전달하는 권한 오류와 화면에 표시할 문구. */
const PERMISSION_MESSAGE: Record<string, string> = {
  "Permission dismissed": "권한 요청 창이 닫혔습니다. 다시 시도해 주세요.",
  "Permission denied by user": "공유가 취소되었습니다.",
  "Permission denied by system":
    "기기 설정에서 브라우저의 카메라 또는 화면 녹화 권한을 허용해 주세요.",
};

/** 브라우저 오류 이름과 화면에 표시할 문구. */
const BROWSER_ERROR_MESSAGE: Record<string, string> = {
  NotAllowedError:
    "권한이 거부되었습니다. 브라우저 설정에서 권한을 허용해 주세요.",
  NotFoundError: "사용할 수 있는 카메라 또는 화면을 찾을 수 없습니다.",
  NotReadableError:
    "카메라 또는 화면을 사용할 수 없습니다. 다른 앱에서 사용 중인지 확인해 주세요.",
};

/**
 * 오류를 화면에 표시할 한국어 문구로 변환하는 함수.
 * @param error 변환할 오류.
 * @param fallback 한국어 문구가 없는 오류에 표시할 문구.
 * @returns 화면에 표시할 문구.
 */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  if (/[가-힣]/.test(error.message)) return error.message;
  return (
    PERMISSION_MESSAGE[error.message] ??
    BROWSER_ERROR_MESSAGE[error.name] ??
    fallback
  );
}
