import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/database/client";
import type { ConnectionState } from "@/types/channel";
import type { ChatMessage } from "@/types/message";
import type { Participant, ParticipantSession } from "@/types/participant";
import { CHANNEL_ID_PATTERN } from "@/utils/channel";
import { getErrorMessage } from "@/utils/error";

interface ChannelPresence {
  participantId: string;
  nickname: string;
  avatarIndex: number;
  isHost: boolean;
  channelTitle: string;
  isMobile?: boolean;
}

interface ChatBroadcast extends ChannelPresence {
  from: string;
  body: string;
}

/** 첫 Presence 동기화에 호스트가 없을 때 다음 동기화를 기다리는 시간(밀리초). */
const HOST_LOOKUP_MS = 1500;

/** 채팅 메시지 한 건의 최대 글자 수. */
export const MAX_CHAT_LENGTH = 500;

/** 방 연결 상태와 Presence 참여자 정보를 담는 타입. */
export interface ChannelSessionState {
  connection: ConnectionState;
  participants: Participant[];
  title?: string;
  isEnded: boolean;
  error: string | null;
}

/**
 * 새로운 방의 영문·숫자 8자리 코드를 생성하는 함수.
 * @returns 생성한 방 코드. 실제 개설 시 Presence에서 사용 여부 확인.
 */
export function generateChannelCode(): string {
  return crypto.randomUUID().slice(0, 8).toUpperCase();
}

/**
 * 외부 Presence 메타데이터의 형식과 입력 길이를 검사하는 타입 가드.
 * @param value 수신한 참여자 메타데이터.
 * @returns 허용된 참여자 정보인지 여부.
 */
function isChannelPresence(value: unknown): value is ChannelPresence {
  if (typeof value !== "object" || value === null) return false;
  return (
    "participantId" in value &&
    typeof value.participantId === "string" &&
    value.participantId.length > 0 &&
    value.participantId.length <= 128 &&
    "nickname" in value &&
    typeof value.nickname === "string" &&
    value.nickname.trim().length > 0 &&
    value.nickname.length <= 20 &&
    "avatarIndex" in value &&
    typeof value.avatarIndex === "number" &&
    Number.isInteger(value.avatarIndex) &&
    value.avatarIndex >= 0 &&
    value.avatarIndex <= 1000 &&
    "isHost" in value &&
    typeof value.isHost === "boolean" &&
    "channelTitle" in value &&
    typeof value.channelTitle === "string" &&
    value.channelTitle.length <= 30 &&
    (!("isMobile" in value) || typeof value.isMobile === "boolean")
  );
}

/**
 * 수신한 채팅 메시지의 형식과 길이를 검사하는 타입 가드.
 * @param value 수신한 채팅 메시지.
 * @returns 허용된 채팅 메시지인지 여부.
 */
function isChatBroadcast(value: unknown): value is ChatBroadcast {
  return (
    isChannelPresence(value) &&
    "from" in value &&
    typeof value.from === "string" &&
    value.from.length <= 128 &&
    "body" in value &&
    typeof value.body === "string" &&
    value.body.trim().length > 0 &&
    value.body.length <= MAX_CHAT_LENGTH
  );
}

/**
 * 구독 중인 방의 Presence에서 호스트가 설정한 제목을 찾는 함수.
 * @param channel Presence를 구독 중인 Realtime 채널.
 * @returns 방 제목. 제목이 없으면 빈 문자열, 호스트가 없으면 null.
 */
function findHostTitle(channel: RealtimeChannel): string | null {
  const host = Object.entries(channel.presenceState<Record<string, unknown>>())
    .sort(([firstId], [secondId]) => firstId.localeCompare(secondId))
    .flatMap<unknown>(([, entries]) => entries)
    .filter(isChannelPresence)
    .find((participant) => participant.isHost);
  return host ? host.channelTitle.trim() : null;
}

/**
 * 조회용 채널을 해제하고 클라이언트의 타이머와 이벤트를 정리하는 함수.
 * @param supabase 조회에만 사용한 클라이언트.
 * @param channel 해제할 Realtime 채널.
 */
function closeClient(
  supabase: ReturnType<typeof createClient>,
  channel: RealtimeChannel,
) {
  void supabase.removeChannel(channel).catch(console.error);
  supabase.auth.dispose();
}

/**
 * 코드에 해당하는 방에 호스트가 있는지 확인하는 함수.
 * 참여자로 등록하지 않으므로 다른 참여자의 목록에 표시되지 않는다.
 * @param channelId 확인할 방 코드.
 * @returns 호스트가 있는지 여부로 이행되는 Promise.
 * @throws 연결에 실패하거나 10초 안에 연결되지 않은 경우.
 */
export async function hasChannelHost(channelId: string): Promise<boolean> {
  const supabase = createClient(false);
  const channel = supabase.channel(`channel:${channelId}`);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<boolean>((resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error("채널 연결 시간이 초과되었습니다.")),
        10000,
      );
      channel
        .on("presence", { event: "sync" }, () => {
          clearTimeout(timer);
          if (findHostTitle(channel) !== null) resolve(true);
          // 방금 만든 채널은 첫 동기화에 호스트가 없을 수 있어 다음 동기화를 기다린다.
          else timer = setTimeout(() => resolve(false), HOST_LOOKUP_MS);
        })
        .subscribe((status) => {
          if (status !== "SUBSCRIBED")
            reject(new Error(`채널 연결에 실패했습니다: ${status}`));
        });
    });
  } finally {
    clearTimeout(timer);
    closeClient(supabase, channel);
  }
}

/**
 * 입장하기 전에 호스트가 설정한 방 제목을 구독하는 함수.
 * 참여자로 등록하지 않으므로 다른 참여자의 목록에 표시되지 않는다.
 * @param channelId 조회할 방 코드.
 * @param onTitleChange 방 제목을 전달하는 콜백. 호스트나 제목이 없으면 빈 문자열을 전달.
 * @returns 구독 해제 함수.
 */
export function subscribeChannelTitle(
  channelId: string,
  onTitleChange: (title: string) => void,
) {
  const supabase = createClient(false);
  const channel = supabase.channel(`channel:${channelId}`);
  channel
    .on("presence", { event: "sync" }, () => {
      onTitleChange(findHostTitle(channel) ?? "");
    })
    .subscribe();

  return () => closeClient(supabase, channel);
}

/**
 * Presence로 방을 개설하거나 호스트가 있는 방에 입장하는 함수.
 * @param channelId 접속할 방 코드.
 * @param session 현재 참여자의 세션과 생성 의도.
 * @param onStateChange 연결 상태·참여자·제목·오류를 전달하는 콜백.
 * 콜백의 반환값은 사용하지 않음.
 * @param onMessage 참여자가 보낸 채팅 메시지를 전달하는 콜백.
 * 본인이 보낸 메시지도 전송 완료 후 전달하며 콜백의 반환값은 사용하지 않음.
 * @returns 채널 해제와 채팅 전송 메서드를 가진 객체.
 */
export function connectChannel(
  channelId: string,
  session: ParticipantSession,
  onStateChange: (state: ChannelSessionState) => void,
  onMessage: (message: ChatMessage) => void,
) {
  const metadata: ChannelPresence = {
    participantId: session.participantId,
    nickname: session.nickname,
    avatarIndex: session.avatarIndex,
    isHost: session.isHost,
    channelTitle: session.channelTitle ?? "",
    isMobile: matchMedia("(pointer: coarse)").matches,
  };
  if (!CHANNEL_ID_PATTERN.test(channelId) || !isChannelPresence(metadata)) {
    throw new Error("방 코드 또는 참여자 정보가 올바르지 않습니다.");
  }

  // shortcut: 공개 Presence는 호스트 신원을 보장하지 않음, 비공개 채널 도입 시 서버 권한 검증 필요.
  const supabase = createClient(false);
  const presenceKey = crypto.randomUUID();
  const channel = supabase.channel(`channel:${channelId}`, {
    config: { presence: { key: presenceKey }, broadcast: { ack: true } },
  });
  let isClosed = false;
  let isSubscribed = false;
  let isTracking = false;
  let isTracked = false;
  let hasJoined = false;
  let isWaitingForHost = false;
  let lastState: ChannelSessionState | null = null;
  let timer = setTimeout(
    () => fail(new Error("채널 연결 시간이 초과되었습니다.")),
    10000,
  );

  /**
   * 채널 구독과 입장 대기를 정리하는 함수. 호스트이면 게스트에게 종료를 먼저 알린다.
   * @returns 채널 해제 완료 시 이행되는 Promise.
   * @throws 채널 해제 결과가 ok가 아닌 경우.
   */
  async function disconnectChannel() {
    if (isClosed) return;
    isClosed = true;
    clearTimeout(timer);
    if (session.isHost && isTracked) {
      await channel
        .send({ type: "broadcast", event: "channel-ended", payload: {} })
        .catch(console.error);
    }
    const result = await supabase.removeChannel(channel);
    supabase.auth.dispose();
    if (result !== "ok") throw new Error("채널 연결 해제에 실패했습니다.");
  }

  /**
   * 입장 오류 또는 호스트 종료 상태를 전달하고 연결을 정리하는 함수.
   * @param error 사용자에게 표시할 오류.
   * @param isEnded 호스트 퇴장으로 방이 종료되었는지 여부.
   * @returns 반환값 없음. 채널 해제 완료는 기다리지 않음.
   */
  function fail(error: unknown, isEnded = false) {
    if (isClosed) return;
    onStateChange({
      connection: "failed",
      participants: [],
      isEnded,
      error:
        getErrorMessage(error, "채널 연결에 실패했습니다."),
    });
    void disconnectChannel().catch(console.error);
  }

  /**
   * 끊긴 연결의 상태를 표시하고 Realtime의 자동 재연결을 기다리는 함수.
   * @returns 반환값 없음. 10초 안에 복구되지 않으면 연결 끊김 상태를 전달.
   */
  function waitForReconnect() {
    isSubscribed = false;
    if (!isTracked || !lastState) return;
    isTracked = false;
    isWaitingForHost = false;
    clearTimeout(timer);
    lastState = { ...lastState, connection: "degraded" };
    onStateChange(lastState);
    timer = setTimeout(() => {
      if (isClosed || !lastState) return;
      lastState = { ...lastState, connection: "failed" };
      onStateChange(lastState);
    }, 10000);
  }

  /**
   * 연결이 끊긴 호스트의 복귀를 기다리는 함수.
   * @returns 반환값 없음. 30초 안에 복귀하지 않으면 채널 종료 상태를 전달.
   */
  function waitForHost() {
    if (isWaitingForHost || !lastState) return;
    isWaitingForHost = true;
    clearTimeout(timer);
    lastState = { ...lastState, connection: "degraded" };
    onStateChange(lastState);
    timer = setTimeout(
      () => fail(new Error("호스트가 채널을 나갔습니다."), true),
      30000,
    );
  }

  /**
   * 검증한 Presence 정보를 접속별 참여자 목록으로 변환하는 함수.
   * @returns 화면 공유용 세션과 구분되는 접속별 참여자 목록.
   */
  function getParticipants() {
    const participants: (Participant & {
      channelTitle: string;
      participantId: string;
    })[] = [];
    for (const [id, entries] of Object.entries(
      channel.presenceState<Record<string, unknown>>(),
    )) {
      if (id.length === 0 || id.length > 128) continue;
      for (const entry of entries) {
        if (!isChannelPresence(entry)) continue;
        participants.push({
          id,
          participantId: entry.participantId,
          nickname: entry.nickname,
          avatarIndex: entry.avatarIndex,
          isHost: entry.isHost,
          isSelf: id === presenceKey,
          status: "online",
          isMobile: entry.isMobile,
          channelTitle: entry.channelTitle,
        });
        break;
      }
    }
    return participants;
  }

  /**
   * 첫 Presence 동기화 후 입장을 판정하고 참여자 변경을 전달하는 콜백.
   * @returns 참여자 등록과 상태 처리 완료 시 이행되는 Promise.
   */
  async function handlePresenceSync() {
    if (isClosed || !isSubscribed || isTracking) return;
    const participants = getParticipants();
    const hosts = participants
      .filter((participant) => participant.isHost)
      .sort((first, second) => first.id.localeCompare(second.id));

    if (!isTracked) {
      // 재연결 직후 서버에 남아 있는 이전 연결의 본인 정보는 제외한다.
      const otherHosts = hosts.filter((host) => !host.isSelf);
      if (
        session.isHost &&
        otherHosts.some((host) => host.participantId === session.participantId)
      ) {
        return;
      }
      if (session.isHost && otherHosts.length > 0) {
        fail(
          new Error("이미 사용 중인 채널 코드입니다. 새 채널을 만들어 주세요."),
        );
        return;
      }
      if (!session.isHost && !hasJoined && hosts.length === 0) {
        // 방금 만든 채널은 첫 동기화에 호스트가 없을 수 있어 다음 동기화를 기다린다.
        clearTimeout(timer);
        timer = setTimeout(
          () => fail(new Error("호스트가 없는 채널에는 입장할 수 없습니다.")),
          5000,
        );
        return;
      }
      isTracking = true;
      try {
        const result = await channel.track(metadata);
        if (isClosed || !isSubscribed) return;
        if (result !== "ok") throw new Error("참여자 등록에 실패했습니다.");
        isTracked = true;
      } catch (error) {
        fail(error);
      } finally {
        isTracking = false;
      }
      if (!isClosed) void handlePresenceSync();
      return;
    }

    if (!participants.some((participant) => participant.isSelf)) return;
    const host = hosts[0];
    if (!host && hasJoined) {
      waitForHost();
      return;
    }
    if (!host || (session.isHost && !host.isSelf)) {
      fail(
        new Error(
          session.isHost
            ? "이미 사용 중인 채널 코드입니다. 새 채널을 만들어 주세요."
            : "호스트가 채널을 나갔습니다.",
        ),
      );
      return;
    }
    clearTimeout(timer);
    isWaitingForHost = false;
    hasJoined = true;
    lastState = {
      connection: "connected",
      participants,
      title: host.channelTitle || undefined,
      isEnded: false,
      error: null,
    };
    onStateChange(lastState);
  }

  /**
   * 채팅 메시지를 화면 표시용 정보로 변환해 전달하는 함수.
   * @param message 보낸 참여자의 정보와 본문.
   * @returns 반환값 없음.
   */
  function receiveMessage({
    from,
    nickname,
    avatarIndex,
    isHost,
    body,
  }: ChatBroadcast) {
    if (isClosed) return;
    onMessage({
      id: crypto.randomUUID(),
      participantId: from,
      nickname,
      avatarIndex,
      isHost,
      isSelf: from === presenceKey,
      body,
      sentAt: Date.now(),
    });
  }

  /**
   * 채팅 메시지를 모든 참여자에게 전송하는 함수.
   * @param body 전송할 메시지 본문.
   * @returns 전송 완료 시 이행되는 Promise.
   * @throws 채널에 입장하지 않았거나 전송 결과가 ok가 아닌 경우.
   */
  async function sendMessage(body: string) {
    const message: ChatBroadcast = { ...metadata, from: presenceKey, body };
    const result = isTracked
      ? await channel.send({
          type: "broadcast",
          event: "chat",
          payload: message,
        })
      : "error";
    if (result !== "ok") throw new Error("메시지 전송에 실패했습니다.");
    receiveMessage(message);
  }

  channel
    .on("presence", { event: "sync" }, handlePresenceSync)
    .on("broadcast", { event: "channel-ended" }, () => {
      if (!session.isHost) fail(new Error("호스트가 채널을 나갔습니다."), true);
    })
    .on("broadcast", { event: "chat" }, ({ payload }) => {
      if (isChatBroadcast(payload) && payload.from !== presenceKey)
        receiveMessage(payload);
    })
    .subscribe((status) => {
      if (isClosed) return;
      if (hasJoined && (status === "CHANNEL_ERROR" || status === "TIMED_OUT")) {
        waitForReconnect();
        return;
      }
      if (status !== "SUBSCRIBED") {
        fail(new Error(`채널 연결에 실패했습니다: ${status}`));
        return;
      }
      isSubscribed = true;
    });

  return { disconnect: disconnectChannel, sendMessage };
}
