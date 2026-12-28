"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { getRandomAvatarIndex } from "@/components/common/ParticipantAvatar";
import { UnsupportedBrowser } from "@/components/channel/UnsupportedBrowser";
import { useStageView } from "@/components/stage/ShareStageLayout";
import { StageButton } from "@/components/stage/StageButton";
import { StageField } from "@/components/stage/StageField";
import { StagePanel } from "@/components/stage/StagePanel";
import { subscribeChannelTitle } from "@/supabase/realtime";
import {
  upsertParticipantSession,
  useParticipantSession,
  type ParticipantSessionSnapshot,
} from "@/utils/participant";
import { getChannelPath } from "@/utils/channel";

const LINK_CLASS_NAME =
  "p-2 text-stage-link font-medium underline-offset-4 outline-stage-ink hover:underline focus-visible:outline-2";

interface ChannelJoinViewProps {
  channelId: string;
  /**
   * 방 연결 모듈에서 기존 호스트의 Presence를 확인한 뒤 생성·입장을 판정한다.
   */
  isHost: boolean;
}

export function ChannelJoinView({ channelId, isHost }: ChannelJoinViewProps) {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [avatarIndex, setAvatarIndex] = useState(0);
  const [title, setTitle] = useState("");
  // 게스트가 입장하기 전에 받아온 채널 이름
  const [hostTitle, setHostTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  // 호스트는 제목 입력 → 닉네임/아바타 설정
  // 게스트는 단계 없이 바로 시작
  const [step, setStep] = useState<"title" | "identity">(
    isHost ? "title" : "identity",
  );

  // 이미 이 channel에 참여자 세션이 있으면(예: 자기 공유 링크 재클릭) 기존 값을 프리필하고,
  // 없으면 랜덤 아바타를 배정한다.
  const sessionSnapshot = useParticipantSession(channelId);
  const [appliedSnapshot, setAppliedSnapshot] =
    useState<ParticipantSessionSnapshot | null>(null);
  if (sessionSnapshot.resolved && sessionSnapshot !== appliedSnapshot) {
    setAppliedSnapshot(sessionSnapshot);
    if (sessionSnapshot.session) {
      setNickname(sessionSnapshot.session.nickname);
      setAvatarIndex(sessionSnapshot.session.avatarIndex);
      setTitle(sessionSnapshot.session.channelTitle ?? "");
    } else {
      setAvatarIndex(getRandomAvatarIndex());
    }
  }

  useEffect(() => {
    if (!isHost) return subscribeChannelTitle(channelId, setHostTitle);
  }, [channelId, isHost]);

  // 터치 기기에서는 키보드가 화면을 가리지 않도록 자동으로 포커스하지 않는다.
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (matchMedia("(pointer: fine)").matches)
      inputRef.current?.focus({ preventScroll: true });
  }, [step]);

  const isTitleStep = isHost && step === "title";
  const channelName = isHost ? title.trim() : hostTitle;
  const heading = isHost
    ? `${(!isTitleStep && channelName) || "새로운"} 채널 생성`
    : `${channelName} 채널 입장`.trim();
  const description = isTitleStep
    ? "채널 이름을 설정하세요."
    : "사용할 닉네임과 아바타를 설정하세요.";
  const stageView = useMemo(
    () => ({
      step,
      isHost,
      heading,
      description,
      title,
      nickname,
      avatarIndex,
      onAvatarIndexChange: setAvatarIndex,
    }),
    [step, isHost, heading, description, title, nickname, avatarIndex],
  );
  useStageView(stageView);

  function handleTitleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStep("identity");
  }

  function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError("닉네임을 입력하세요.");
      return;
    }
    setError(null);
    setIsJoining(true);
    upsertParticipantSession(channelId, trimmed, avatarIndex, isHost, title);
    router.push(getChannelPath(channelId));
  }

  if (sessionSnapshot.resolved && !("RTCPeerConnection" in window)) {
    return (
      <div className="absolute inset-0 z-10 flex bg-background text-foreground">
        <UnsupportedBrowser />
      </div>
    );
  }

  if (isTitleStep) {
    return (
      <StagePanel
        heading={heading}
        description={description}
        isDescriptionOnScreen
      >
        <form onSubmit={handleTitleSubmit} noValidate>
          <StageField
            key="title"
            ref={inputRef}
            label="채널 이름 (선택)"
            placeholder="채널 이름을 입력하세요"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={30}
          />
          <StageButton type="submit" hasArrow className="mt-2.5">
            다음
          </StageButton>
        </form>
        <div className="mt-[clamp(6px,1.2svh,12px)] flex justify-center">
          <Link href="/" className={LINK_CLASS_NAME}>
            메인으로
          </Link>
        </div>
      </StagePanel>
    );
  }

  return (
    <StagePanel
      heading={heading}
      description={description}
      isDescriptionOnScreen
    >
      <form onSubmit={handleJoin} noValidate>
        <StageField
          key="nickname"
          ref={inputRef}
          label="닉네임"
          placeholder="닉네임을 입력하세요"
          value={nickname}
          onChange={(event) => {
            setNickname(event.target.value);
            if (error) setError(null);
          }}
          error={error}
          maxLength={20}
        />
        <StageButton
          type="submit"
          hasArrow
          isLoading={isJoining}
          className="mt-2.5"
        >
          {isHost ? "채널 생성" : "채널 입장"}
        </StageButton>
      </form>
      <div className="mt-[clamp(6px,1.2svh,12px)] flex justify-center gap-7">
        {isHost && (
          <button
            type="button"
            onClick={() => setStep("title")}
            className={LINK_CLASS_NAME}
          >
            이전으로
          </button>
        )}
        <Link href="/" className={LINK_CLASS_NAME}>
          메인으로
        </Link>
      </div>
    </StagePanel>
  );
}
