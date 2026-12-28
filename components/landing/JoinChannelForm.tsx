"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { StageField } from "@/components/stage/StageField";
import { getChannelJoinPath } from "@/utils/channel";

const CHANNEL_CODE_PATTERN = /^[A-Z0-9]{8}$/;

export function JoinChannelForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();

    if (!normalized) {
      setError("Channel 코드를 입력하세요.");
      return;
    }
    if (!CHANNEL_CODE_PATTERN.test(normalized)) {
      setError("코드는 영문/숫자 8자리입니다.");
      return;
    }
    setError(null);
    router.push(getChannelJoinPath(normalized));
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <StageField
        label="코드로 참여하기"
        placeholder="코드 입력"
        value={code}
        onChange={(event) => {
          setCode(event.target.value);
          if (error) setError(null);
        }}
        error={error}
        isEmphasized
        className="uppercase placeholder:text-stage-ink/70 not-placeholder-shown:tracking-[0.09em]"
        autoCapitalize="characters"
        maxLength={8}
      >
        <button
          type="submit"
          className="m-1.5 shrink-0 cursor-pointer rounded-[7px] bg-stage-ink px-6 text-stage-control font-semibold text-stage-on-ink outline-offset-3 outline-stage-ink focus-visible:outline-2"
        >
          참여
        </button>
      </StageField>
    </form>
  );
}
