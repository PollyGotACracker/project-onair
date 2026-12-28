import type { ParticipantSession } from "@/types/participant";

/** 커서 위치를 전송하는 최소 간격(밀리초). */
const CURSOR_INTERVAL_MS = 50;

/** 전송 대기 중인 데이터가 이 크기를 넘으면 커서 위치 전송을 미루는 기준(바이트). */
const CURSOR_BUFFER_BYTES = 4096;

/** 양쪽에서 같은 번호로 여는 커서 채널의 번호. 파일 채널에 자동 지정되는 번호와 겹치지 않는 값. */
const CURSOR_CHANNEL_ID = 200;

/** 게스트가 본인 화면에서 보는 본인 커서의 색상 번호. 호스트가 지정한 번호는 게스트에게 전달되지 않는다. */
const OWN_COLOR_INDEX = 7;

/** 본인의 커서를 다른 참여자의 커서와 구분하는 id. */
export const OWN_CURSOR_ID = "own";

/** 공유 영상 안에서의 위치. 왼쪽 위가 0, 오른쪽 아래가 1인 비율. */
interface CursorPosition {
  x: number;
  y: number;
}

/** 채널에 있는 참여자 한 명의 커서. */
interface SharedCursor {
  id: string;
  nickname: string;
  /** 참여자별 색상을 고르는 번호. 호스트가 겹치지 않게 지정하는 값. */
  colorIndex: number;
  /** 커서의 위치. 공유 영상 밖으로 나가거나 채널에서 나가면 null. */
  position: CursorPosition | null;
}

/**
 * 커서 위치가 영상 범위 안의 비율인지 검사하는 타입 가드.
 * @param value 수신한 위치.
 * @returns x와 y가 모두 0 이상 1 이하인 숫자인지 여부.
 */
function isCursorPosition(value: unknown): value is CursorPosition {
  return (
    typeof value === "object" &&
    value !== null &&
    "x" in value &&
    typeof value.x === "number" &&
    value.x >= 0 &&
    value.x <= 1 &&
    "y" in value &&
    typeof value.y === "number" &&
    value.y >= 0 &&
    value.y <= 1
  );
}

/**
 * 데이터 채널로 받은 커서 메시지의 형식과 길이를 검사해 변환하는 함수.
 * @param data 수신한 메시지.
 * @returns 검사를 통과한 커서. 형식이 맞지 않으면 null.
 */
function parseCursor(data: unknown): SharedCursor | null {
  if (typeof data !== "string" || data.length > 1024) return null;
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    return null;
  }
  if (
    typeof value !== "object" ||
    value === null ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    value.id.length > 128 ||
    !("nickname" in value) ||
    typeof value.nickname !== "string" ||
    value.nickname.trim().length === 0 ||
    value.nickname.length > 20 ||
    !("colorIndex" in value) ||
    typeof value.colorIndex !== "number" ||
    !Number.isInteger(value.colorIndex) ||
    value.colorIndex < 0 ||
    !("position" in value) ||
    (value.position !== null && !isCursorPosition(value.position))
  )
    return null;
  return {
    id: value.id,
    nickname: value.nickname,
    colorIndex: value.colorIndex,
    position: value.position,
  };
}

/** 참여자 연결에 추가한 커서 채널과 색상 번호. */
interface CursorPeer {
  channel: RTCDataChannel;
  colorIndex: number;
  /** 전송이 밀려 보내지 않은 커서 위치가 있는지 여부. */
  hasSkipped: boolean;
}

/** 참여자 사이의 커서 공유를 제어하는 객체. */
export type CursorShare = ReturnType<typeof createCursorShare>;

/**
 * 참여자 연결로 커서를 주고받고 현재 커서 목록을 관리하는 함수.
 * 게스트끼리는 연결되어 있지 않으므로 호스트가 게스트의 커서를 다른 게스트에게 전달한다.
 * @param session 현재 참여자의 세션과 호스트 여부.
 * @returns connect, disconnect, move, subscribe, getCursors 메서드를 가진 객체.
 */
export function createCursorShare(session: ParticipantSession) {
  const peers = new Map<string, CursorPeer>();
  const cursors = new Map<string, SharedCursor>();
  const listeners = new Set<() => void>();
  let snapshot: SharedCursor[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingPosition: CursorPosition | null | undefined;

  /** 변경된 커서 목록을 구독 중인 화면에 알리는 함수. */
  function publish() {
    snapshot = [...cursors.values()];
    listeners.forEach((listener) => listener());
  }

  /** 커서를 목록에 반영하는 함수. 위치가 없으면 목록에서 제거한다. */
  function update(cursor: SharedCursor) {
    // 기존 항목의 순서를 유지해야 커서가 끊기지 않고 이동한다.
    if (cursor.position) cursors.set(cursor.id, cursor);
    else if (!cursors.delete(cursor.id)) return;
    publish();
  }

  /** 연결된 참여자에게 커서를 전송하는 함수. 전송이 밀린 연결에는 밀린 데이터가 줄어든 뒤 마지막 위치를 전송한다. */
  function send(cursor: SharedCursor, excludedId?: string) {
    for (const [id, peer] of peers) {
      if (id === excludedId || peer.channel.readyState !== "open") continue;
      if (cursor.position && peer.channel.bufferedAmount > CURSOR_BUFFER_BYTES)
        peer.hasSkipped = true;
      else peer.channel.send(JSON.stringify(cursor));
    }
  }

  /** 참여자 한 명에게 그 참여자의 커서를 제외한 현재 커서를 모두 전송하는 함수. */
  function sendCurrentCursors(id: string, { channel }: CursorPeer) {
    for (const cursor of cursors.values())
      if (cursor.id !== id)
        channel.send(
          JSON.stringify(
            cursor.id === OWN_CURSOR_ID
              ? getOwnCursor(cursor.position)
              : cursor,
          ),
        );
  }

  /** 본인의 커서를 다른 참여자에게 전송할 형식으로 반환하는 함수. */
  function getOwnCursor(position: CursorPosition | null): SharedCursor {
    return {
      id: session.participantId,
      nickname: session.nickname,
      colorIndex: 0,
      position,
    };
  }

  /** 대기 중인 본인의 커서 위치를 정해진 간격으로 전송하는 함수. */
  function flush() {
    timer = undefined;
    if (pendingPosition === undefined) return;
    send(getOwnCursor(pendingPosition));
    pendingPosition = undefined;
    timer = setTimeout(flush, CURSOR_INTERVAL_MS);
  }

  /** 받은 커서를 목록에 반영하고, 호스트이면 보낸 사람과 색상을 지정해 다른 게스트에게 전달하는 함수. */
  function receive(id: string, peer: CursorPeer, data: unknown) {
    const received = parseCursor(data);
    if (!received || peers.get(id) !== peer) return;
    if (!session.isHost) {
      update(received);
      return;
    }
    const cursor = { ...received, id, colorIndex: peer.colorIndex };
    update(cursor);
    send(cursor, id);
  }

  return {
    /**
     * 참여자 연결에 커서 채널을 추가하는 메서드. SDP를 생성하기 전에 호출한다.
     * @param id 상대 참여자의 연결 ID.
     * @param pc 상대 참여자와의 연결.
     */
    connect(id: string, pc: RTCPeerConnection) {
      // 0번은 호스트의 색상이다.
      const usedColors = new Set(
        Array.from(peers.values(), ({ colorIndex }) => colorIndex),
      );
      let colorIndex = 1;
      while (usedColors.has(colorIndex)) colorIndex += 1;
      const peer: CursorPeer = {
        channel: pc.createDataChannel("cursor", {
          negotiated: true,
          id: CURSOR_CHANNEL_ID,
        }),
        colorIndex,
        hasSkipped: false,
      };
      peers.set(id, peer);
      peer.channel.onmessage = ({ data }) => receive(id, peer, data);
      // 움직이지 않는 커서도 보이도록 연결된 직후 현재 커서를 모두 전송한다.
      peer.channel.onopen = () => sendCurrentCursors(id, peer);
      peer.channel.bufferedAmountLowThreshold = CURSOR_BUFFER_BYTES;
      peer.channel.onbufferedamountlow = () => {
        if (!peer.hasSkipped) return;
        peer.hasSkipped = false;
        sendCurrentCursors(id, peer);
      };
    },
    /**
     * 연결이 종료된 참여자의 커서를 제거하는 메서드.
     * 게스트는 호스트를 통해 받은 모든 커서를 제거한다.
     * @param id 상대 참여자의 연결 ID.
     */
    disconnect(id: string) {
      const peer = peers.get(id);
      if (!peer) return;
      peers.delete(id);
      if (session.isHost) {
        const cursor = {
          id,
          nickname: "-",
          colorIndex: peer.colorIndex,
          position: null,
        };
        update(cursor);
        send(cursor);
        return;
      }
      for (const cursorId of cursors.keys())
        if (cursorId !== OWN_CURSOR_ID) cursors.delete(cursorId);
      publish();
    },
    /**
     * 본인의 커서 위치를 화면에 표시하고 다른 참여자에게 전송하는 메서드.
     * 짧은 간격으로 호출하면 마지막 위치만 전송한다.
     * @param position 커서의 위치. 공유 영상 밖이면 null.
     */
    move(position: CursorPosition | null) {
      // 제거한 커서를 반복해서 전송하지 않는다.
      if (!position && !cursors.has(OWN_CURSOR_ID)) return;
      update({
        id: OWN_CURSOR_ID,
        nickname: session.nickname,
        colorIndex: session.isHost ? 0 : OWN_COLOR_INDEX,
        position,
      });
      pendingPosition = position;
      if (!timer) flush();
    },
    /**
     * 커서 목록의 변경을 구독하는 메서드.
     * @param listener 목록이 바뀔 때 호출하는 콜백.
     * @returns 구독을 해제하는 함수.
     */
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** 현재 커서 목록을 반환하는 메서드. 변경이 없으면 같은 배열을 반환한다. */
    getCursors() {
      return snapshot;
    },
  };
}
