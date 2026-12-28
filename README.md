# Slipfile

서버 없이 호스트가 만든 임시 Channel에서 여러 게스트와 화면을 실시간으로 공유하고 파일을 주고받는 서비스

## 주요 기능

- **채널 생성과 입장**: 호스트가 임시 Channel을 만들고 게스트가 8자리 코드로 입장
- **URL과 QR 코드 공유**: 공유 URL 또는 QR 코드로 Channel을 게스트에게 전달
- **화면 공유**: 호스트의 기기 화면 또는 캠 화면을 WebRTC로 모든 게스트에게 실시간 전달
- **사용자별 커서**: 공유 화면을 가리키는 참여자의 커서와 닉네임을 WebRTC DataChannel로 실시간 표시
- **파일 전송**: 호스트가 올린 파일을 게스트가 수락한 뒤 WebRTC DataChannel로 직접 다운로드
- **실시간 채팅**: Supabase로 참여자 사이 메시지 전송
- **참여자 목록**: Supabase Presence로 접속 중인 참여자, 호스트와 모바일 접속 여부 표시

## 기술 스택

- [Next.js](https://nextjs.org/) 16
- [React](https://react.dev/) 19
- [TypeScript](https://www.typescriptlang.org/)
- [Supabase Realtime](https://supabase.com/docs/guides/realtime): Presence(참여자 상태), Broadcast(WebRTC Signaling, 채팅)
- [WebRTC](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API): 화면 영상, 커서 위치와 파일 전송
- [Tailwind CSS](https://tailwindcss.com/) 4와 [shadcn/ui](https://ui.shadcn.com/)

## 로컬 실행

- Node.js: 20.9.0 이상
- pnpm: 10.32.0
- Supabase 프로젝트
- WebRTC를 지원하는 최신 브라우저

1. 저장소 루트에서 의존성을 설치한다.

```bash
# 의존성 설치
pnpm install
```

2. 환경변수 예제 파일을 복사한다.

```bash
# 환경변수 설정 파일 생성
cp .env.example .env.local
```

3. 아래 값을 .env.local에 입력한다.
   Supabase 값은 대시보드의 Settings > API Keys에서 확인한다([API keys 안내](https://supabase.com/docs/guides/api/api-keys)).
   모든 값은 브라우저에 공개되는 `NEXT_PUBLIC_` 값이며, 값을 바꾸면 개발 서버를 다시 시작한다.

| **변수**                               | **필수** | **설명**                                             |
| -------------------------------------- | :------: | ---------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             |   필수   | Supabase 프로젝트 URL                                |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |   필수   | Supabase publishable key                             |
| `NEXT_PUBLIC_SITE_URL`                 |   선택   | 공유 URL의 기준 주소. 기본값은 현재 접속한 주소     |

4. 개발 서버를 실행한다.

```bash
# 개발 서버 실행
pnpm dev
```

5. 터미널에 표시된 주소로 접속한다.
6. 빌드는 다음 커맨드를 사용한다.

```bash
# 배포용 빌드
pnpm build
```

## 사용 방법

1. 호스트가 닉네임을 입력하고 Channel을 만든다.
2. 호스트가 Channel 코드 또는 공유 URL을 게스트에게 전달한다.
3. 게스트가 8자리 코드를 입력하거나 공유 URL로 접속해 닉네임을 입력하고 입장한다.
4. 호스트가 "화면 공유 시작"을 눌러 공유할 화면을 선택하거나 "카메라 공유 시작"을 누르면 게스트 화면에 영상이 표시된다. 모바일에서는 "후면 카메라" 또는 "전면 카메라"를 선택하며, 화면 공유는 지원하는 브라우저에서만 표시된다.
5. 공유 화면 위에서 마우스를 움직이면 다른 참여자의 화면에 커서와 닉네임이 표시된다. 공유 화면 밖으로 나가면 사라지고, 터치 기기에서는 손을 뗀 뒤 3초 동안 표시된다.
6. 호스트가 파일을 추가하면 게스트가 목록에서 수락하고 다운로드한다.

## 구조

```text
.
├── app/                 페이지와 라우트 (랜딩, 채널, 입장)
├── components/
│   ├── channel/         채널 화면 컴포넌트
│   ├── landing/         랜딩 화면 컴포넌트
│   ├── stage/           랜딩과 입장 화면의 3D 배경과 공통 입력 컴포넌트
│   └── ui/              공통 UI 컴포넌트
├── lib/
│   ├── share-stage/     랜딩과 입장 화면의 WebGL 렌더링과 표시 문구
│   ├── screen-share.ts  화면 공유 WebRTC 연결
│   ├── cursor.ts        커서 공유와 메시지 검사
│   ├── file-share.ts    파일 전송 연결과 상태 관리
│   └── file-transfer.ts 파일 청크 송수신
├── supabase/            Realtime 채널 연결과 입장 판정
├── database/            Supabase 클라이언트 생성
└── docs/                WebRTC 조사와 구현 계획
```
