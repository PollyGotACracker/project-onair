import { useSyncExternalStore } from "react";
import type { ParticipantSession } from "@/types/participant";

function getStorageKey(channelId: string): string {
  return `onair:channel:${channelId}`;
}

/**
 * 새 참여자 세션을 생성하는 함수.
 * channel 진입 시 한 번만 호출하고, 이후에는 {@link upsertParticipantSession}에서 재사용한다.
 */
function createParticipantSession(
  nickname: string,
  avatarIndex: number,
  isHost: boolean,
): ParticipantSession {
  return {
    participantId: crypto.randomUUID(),
    nickname,
    avatarIndex,
    isHost,
  };
}

/** sessionStorage의 참여자 세션 문자열을 읽는 함수. 접근할 수 없으면 null을 반환한다. */
function readStoredSession(channelId: string): string | null {
  try {
    return sessionStorage.getItem(getStorageKey(channelId));
  } catch {
    return null;
  }
}

/** 저장된 문자열을 참여자 세션으로 변환하는 함수. 값이 없거나 변환할 수 없으면 null을 반환한다. */
function parseSession(raw: string | null): ParticipantSession | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ParticipantSession;
  } catch {
    return null;
  }
}

/**
 * 참여자 세션을 sessionStorage에 저장하는 함수.
 * 저장에 실패해도 예외를 던지지 않는다.
 */
function saveParticipantSession(
  channelId: string,
  participantSession: ParticipantSession,
): void {
  try {
    sessionStorage.setItem(
      getStorageKey(channelId),
      JSON.stringify(participantSession),
    );
  } catch {}
}

/**
 * 직접 퇴장한 Channel의 참여자 세션을 삭제하는 함수.
 * @param channelId 퇴장할 Channel 코드.
 * @returns 반환값 없음.
 * @throws sessionStorage에 접근하거나 세션을 삭제할 수 없는 경우.
 */
export function removeParticipantSession(channelId: string): void {
  sessionStorage.removeItem(getStorageKey(channelId));
}

/**
 * 기존 참여자 세션의 닉네임·아바타·호스트 제목을 갱신하거나 새로 생성하는 함수.
 * host 판별 기준이 깨지지 않도록 기존 세션은 덮어쓰지 않는다.
 */
export function upsertParticipantSession(
  channelId: string,
  nickname: string,
  avatarIndex: number,
  isHost: boolean,
  channelTitle?: string,
): ParticipantSession {
  const existing = parseSession(readStoredSession(channelId));
  const participantSession: ParticipantSession = existing
    ? { ...existing, nickname, avatarIndex }
    : createParticipantSession(nickname, avatarIndex, isHost);
  const updatedSession = participantSession.isHost
    ? { ...participantSession, channelTitle: channelTitle?.trim() || undefined }
    : participantSession;
  saveParticipantSession(channelId, updatedSession);
  return updatedSession;
}

/**
 * 참여자 세션 조회가 끝났는지와 그 결과를 함께 담는 타입.
 * {@link useParticipantSession}이 반환한다.
 */
export interface ParticipantSessionSnapshot {
  /** 클라이언트에서 sessionStorage 조회를 마쳤는지 여부 */
  resolved: boolean;
  session: ParticipantSession | null;
}

const UNRESOLVED_SNAPSHOT: ParticipantSessionSnapshot = {
  resolved: false,
  session: null,
};

const snapshotCache = new Map<
  string,
  { raw: string | null; snapshot: ParticipantSessionSnapshot }
>();

function getParticipantSessionSnapshot(
  channelId: string,
): ParticipantSessionSnapshot {
  const raw = readStoredSession(channelId);

  const cached = snapshotCache.get(channelId);
  if (cached && cached.raw === raw) {
    return cached.snapshot;
  }

  const snapshot: ParticipantSessionSnapshot = {
    resolved: true,
    session: parseSession(raw),
  };
  snapshotCache.set(channelId, { raw, snapshot });
  return snapshot;
}

function getParticipantSessionServerSnapshot(): ParticipantSessionSnapshot {
  return UNRESOLVED_SNAPSHOT;
}

function subscribeToParticipantSession(): () => void {
  // 외부 변경을 구독할 필요 없음
  return () => {};
}

/**
 * channelId에 해당하는 참여자 세션을 sessionStorage에서 읽어오는 훅.
 * 서버 렌더링·최초 하이드레이션 동안 하이드레이션 오류를 피하기 위해 `resolved: false`를 반환하고,
 * 이후 클라이언트에서 실제 값으로 동기화된다.
 */
export function useParticipantSession(
  channelId: string,
): ParticipantSessionSnapshot {
  return useSyncExternalStore(
    subscribeToParticipantSession,
    () => getParticipantSessionSnapshot(channelId),
    getParticipantSessionServerSnapshot,
  );
}
