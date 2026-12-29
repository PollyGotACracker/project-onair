import type { RealtimeChannel } from "@supabase/supabase-js";
import type { createClient } from "@/database/client";

/** ICE 후보 수집을 기다리는 최대 시간(밀리초). */
const ICE_TIMEOUT_MS = 3000;
/** 신호 메시지의 참여자 ID와 연결 ID의 최대 길이. */
const MAX_ID_LENGTH = 128;
/** 신호 메시지 SDP의 최대 길이. */
const MAX_SDP_LENGTH = 131072;

/** WebRTC 연결을 맺기 위해 교환하는 메시지. */
export interface RtcSignal {
  from: string;
  to: string;
  connectionId: string;
  description: RTCSessionDescriptionInit;
}

/**
 * 연결 메시지의 형식과 길이를 검사하는 타입 가드.
 * @param value 수신한 연결 메시지.
 * @returns 허용된 offer 또는 answer 메시지인지 여부.
 */
export function isRtcSignal(value: unknown): value is RtcSignal {
  if (typeof value !== "object" || value === null) return false;
  return (
    "from" in value &&
    typeof value.from === "string" &&
    value.from.length <= MAX_ID_LENGTH &&
    "to" in value &&
    typeof value.to === "string" &&
    value.to.length <= MAX_ID_LENGTH &&
    "connectionId" in value &&
    typeof value.connectionId === "string" &&
    value.connectionId.length <= MAX_ID_LENGTH &&
    "description" in value &&
    typeof value.description === "object" &&
    value.description !== null &&
    "type" in value.description &&
    (value.description.type === "offer" ||
      value.description.type === "answer") &&
    "sdp" in value.description &&
    typeof value.description.sdp === "string" &&
    value.description.sdp.length > 0 &&
    value.description.sdp.length <= MAX_SDP_LENGTH
  );
}

/** STUN 서버를 사용하는 영상·데이터 연결을 생성하는 함수. */
export function createPeerConnection(): RTCPeerConnection {
  return new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });
}

/**
 * SDP에 포함할 ICE 후보 수집을 최대 3초 동안 기다리는 함수.
 * 가상 네트워크 어댑터 등으로 수집이 늦어지면 그때까지 수집한 후보만 사용한다.
 * @param pc 수집 상태를 확인할 연결.
 * @param signal 연결 종료를 알리는 신호.
 * @param abortMessage 연결이 종료된 경우의 오류 문구.
 * @returns 수집 완료 또는 대기 시간 경과 시 이행되는 Promise.
 * @throws 연결이 종료된 경우.
 */
export function waitForIce(
  pc: RTCPeerConnection,
  signal: AbortSignal,
  abortMessage: string,
): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(), ICE_TIMEOUT_MS);
    /** 타이머와 이벤트 구독을 정리하고 ICE 대기를 완료하는 함수. */
    function finish(error?: Error) {
      clearTimeout(timer);
      pc.removeEventListener("icegatheringstatechange", handleChange);
      signal.removeEventListener("abort", handleAbort);
      if (error) reject(error);
      else resolve();
    }
    /** ICE 수집 완료 상태를 확인하는 이벤트 콜백. */
    function handleChange() {
      if (pc.iceGatheringState === "complete") finish();
    }
    /** 연결 종료 시 ICE 대기를 취소하는 이벤트 콜백. */
    function handleAbort() {
      finish(new Error(abortMessage));
    }
    pc.addEventListener("icegatheringstatechange", handleChange);
    signal.addEventListener("abort", handleAbort, { once: true });
    if (signal.aborted) handleAbort();
    else handleChange();
  });
}

/**
 * Realtime 채널 해제를 요청하고 실패를 콘솔에 기록하는 함수.
 * 해제 완료는 기다리지 않는다.
 * @param supabase 채널을 생성한 클라이언트.
 * @param channel 해제할 Realtime 채널.
 * @param errorMessage 해제에 실패한 경우 기록할 문구.
 */
export function removeRealtimeChannel(
  supabase: ReturnType<typeof createClient>,
  channel: RealtimeChannel,
  errorMessage: string,
): void {
  void supabase
    .removeChannel(channel)
    .then((result) => {
      if (result !== "ok") console.error(errorMessage);
    })
    .catch(() => console.error(errorMessage));
}
