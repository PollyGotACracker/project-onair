"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { StageField } from "@/components/stage/StageField";
import { hasChannelHost } from "@/supabase/realtime";
import { getChannelJoinPath } from "@/utils/channel";

const CHANNEL_CODE_LENGTH = 8;
const CHANNEL_CODE_PATTERN = /^[A-Z0-9]{8}$/;

export function JoinChannelForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isChecking) return;
    const normalized = code.toUpperCase();

    if (!normalized) {
      setError("채널 코드를 입력하세요.");
      return;
    }
    if (!CHANNEL_CODE_PATTERN.test(normalized)) {
      setError("코드는 영문/숫자 8자리입니다.");
      return;
    }
    setError(null);
    setIsChecking(true);
    try {
      const hasHost = await hasChannelHost(normalized);
      // 확인하는 동안 다른 화면으로 이동했으면 결과를 사용하지 않는다.
      if (!isMountedRef.current) return;
      if (hasHost) {
        router.push(getChannelJoinPath(normalized));
        return;
      }
      setError("존재하지 않는 채널입니다.");
    } catch {
      setError("채널을 확인하지 못했습니다. 다시 시도하세요.");
    }
    setIsChecking(false);
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <StageField
        label="채널 참여하기"
        value={code}
        onChange={(event) => {
          const value = event.target.value.replace(/[\s-]/g, "");
          setCode(value.slice(0, CHANNEL_CODE_LENGTH));
          if (error) setError(null);
        }}
        error={error}
        readOnly={isChecking}
        autoCapitalize="characters"
        codeLength={CHANNEL_CODE_LENGTH}
      >
        <button
          type="submit"
          aria-label="참여"
          aria-busy={isChecking}
          className="m-1.5 flex min-w-[4.1em] shrink-0 items-center justify-center rounded-[7px] bg-stage-ink px-5 text-stage-control font-semibold max-lg:px-3.5 max-lg:text-base text-stage-on-ink outline-offset-3 outline-stage-ink focus-visible:outline-2"
        >
          {isChecking ? (
            <Loader2 className="size-[19px] animate-spin" />
          ) : (
            "참여"
          )}
        </button>
      </StageField>
    </form>
  );
}
