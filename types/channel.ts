/** Channel의 WebRTC 연결 상태를 나타내는 타입. */
export type ConnectionState =
  | "connecting" // 연결을 시도하는 중
  | "connected" // 연결이 정상적으로 이루어진 상태
  | "degraded" // 연결은 유지되지만 불안정한 상태
  | "failed"; // 연결이 끊어진 상태
