import {
  STAGE_CHAT_SECONDS,
  STAGE_FILES,
  STAGE_GUEST_NAME,
  STAGE_HOST_NAME,
  STAGE_LOOP_SECONDS,
} from "@/lib/share-stage/content";
import {
  createStageGeometry,
  getScreenRect,
  getWallTextureSize,
  projectToScreen,
  projectToWall,
  type Point,
  type Rect,
  type StageGeometry,
} from "@/lib/share-stage/geometry";
import { ease, mix } from "@/lib/share-stage/math";
import { readStagePalette } from "@/lib/share-stage/palette";
import {
  createRoomRenderer,
  type RoomRenderer,
} from "@/lib/share-stage/room-renderer";
import {
  getChartBar,
  getSharedScreenState,
} from "@/lib/share-stage/shared-screen";
import { getStepDirection, type StageView } from "@/lib/share-stage/view";
import {
  createWallPainter,
  getFileProgress,
  getMessageTransition,
  getSentMessages,
  getTypedMessage,
  type HeadlineLayout,
} from "@/lib/share-stage/wall-painter";

const TRANSITION_SECONDS = 0.62;
const CARET_BLINK_SECONDS = 1.06;
const CAMERA_SWAY = 0.22;
/** 조명 전환을 목표값으로 고정하는 남은 차이. */
const DARKNESS_SNAP = 0.001;
/** 움직임 줄이기 설정에서 표시하는 메인 화면의 시각(초). */
const STILL_LOOP_TIME = 5;

/** 무대를 그리고 배치하는 데 사용하는 DOM 요소 타입. */
export interface ShareStageElements {
  container: HTMLElement;
  canvas: HTMLCanvasElement;
  /** 벽과 바닥이 만나는 위치를 나타내는 요소. */
  floorMarker: HTMLElement;
  hostCursor: HTMLElement;
  guestCursor: HTMLElement;
  /** 벽의 왼쪽 위에 붙은 서비스명. */
  logo: HTMLElement;
  /** 벽의 오른쪽 위에 붙은 조명 스위치. */
  lightSwitch: HTMLElement;
}

/** 실행 중인 무대를 제어하는 객체 타입. */
export interface ShareStage {
  setView(view: StageView): void;
  dispose(): void;
}

/** 커서가 특정 시각(초)에 도착하는 벽면 좌표 타입. */
type CursorStop = [time: number, x: number, y: number];

/** 커서 동선에서 현재 시각의 좌표를 계산하는 함수. 두 지점 사이를 완만한 곡선으로 이동한다. */
function getCursorPoint(time: number, stops: CursorStop[]): Point {
  const nextIndex = stops.findIndex(([stopTime]) => stopTime > time);
  if (nextIndex <= 0) {
    const [, x, y] = stops[nextIndex === 0 ? 0 : stops.length - 1];
    return [x, y];
  }
  const [fromTime, fromX, fromY] = stops[nextIndex - 1];
  const [toTime, toX, toY] = stops[nextIndex];
  const progress = ease((time - fromTime) / (toTime - fromTime));
  const bend = Math.sin(progress * Math.PI) * 0.07;
  const distanceX = toX - fromX;
  const distanceY = toY - fromY;
  return [
    fromX + distanceX * progress - distanceY * bend,
    fromY + distanceY * progress + distanceX * bend,
  ];
}

/** 그래프에서 커서가 가리키는 막대 윗부분의 좌표를 계산하는 함수. */
function getBarPoint(screen: Rect, index: number): Point {
  const { x, y, width } = getChartBar(screen, index);
  return [x + width * 0.1, y + width * 0.35];
}

/** 메인 화면에서 호스트 커서의 좌표를 계산하는 함수. 문구를 선택한 뒤 그래프를 가리킨다. */
function getHostCursorPoint(
  loopTime: number,
  screen: Rect,
  headline: HeadlineLayout,
  unit: number,
  isStill: boolean,
): Point {
  const { baselines, centerX, fontSize, width } = headline;
  const isTight = screen.height < 150 * unit;
  const rest: Point = isTight
    ? [
        screen.x + screen.width - 38 * unit,
        screen.y + screen.height * 0.46,
      ]
    : [
        centerX + width * 0.3,
        Math.min(
          baselines[baselines.length - 1] + fontSize * 0.72,
          screen.y + screen.height - 52 * unit,
        ),
      ];
  if (isStill) return rest;

  const selectionY = headline.selectedY - fontSize * 0.3;
  const start: Point = [headline.selectedX, selectionY];
  const end: Point = [headline.selectedX + headline.selectedWidth, selectionY];
  if (loopTime < 1.3)
    return getCursorPoint(loopTime, [
      [0, ...rest],
      [1.1, ...start],
    ]);
  if (loopTime < 2.6)
    return [mix(start[0], end[0], ease((loopTime - 1.3) / 1.3)), selectionY];
  return getCursorPoint(loopTime, [
    [3, ...end],
    [4.1, ...rest],
    [9.4, ...rest],
    [10.6, ...getBarPoint(screen, 4)],
    [15, ...getBarPoint(screen, 4)],
    [16.4, ...rest],
  ]);
}

/** 메인 화면에서 게스트 커서의 좌표를 계산하는 함수. */
function getGuestCursorPoint(
  loopTime: number,
  screen: Rect,
  unit: number,
  isStill: boolean,
): Point {
  const isTight = screen.height < 150 * unit;
  const first: Point = isTight
    ? [screen.x + 6 * unit, screen.y + screen.height * 0.08]
    : [screen.x + screen.width * 0.86, screen.y + screen.height * 0.2];
  if (isStill) return first;

  const second = getBarPoint(screen, 1);
  const third: Point = isTight
    ? [screen.x + 6 * unit, screen.y + screen.height * 0.46]
    : [
        screen.x + screen.width * 0.1,
        Math.min(
          screen.y + screen.height * 0.8,
          screen.y + screen.height - 52 * unit,
        ),
      ];
  return getCursorPoint(loopTime, [
    [8, ...first],
    [9.6, ...second],
    [14.2, ...second],
    [15.8, ...third],
    [21.5, ...third],
    [23.6, ...first],
  ]);
}

/** 생성과 입장 화면에서 본인 커서의 좌표를 계산하는 함수. */
function getOwnCursorPoint(
  view: StageView,
  screen: Rect,
  { isCompact, unit }: StageGeometry,
): Point {
  const bottom = screen.y + screen.height;
  return [
    screen.x + screen.width * (isCompact ? 0.74 : 0.72),
    view.step === "identity"
      ? screen.y + screen.height * 0.6
      : Math.min(
          screen.y + screen.height * 0.8,
          bottom - (isCompact ? 42 : 52) * unit,
        ),
  ];
}

function isDarkTheme(): boolean {
  return document.documentElement.classList.contains("dark");
}

/**
 * 곡면 벽에 공유 화면을 표시하는 무대를 실행하는 함수.
 * WebGL2나 캔버스의 `roundRect`를 사용할 수 없으면 컨테이너에 `data-fallback` 속성을 추가한다.
 */
export function createShareStage(elements: ShareStageElements): ShareStage {
  const { container, canvas, floorMarker, hostCursor, guestCursor } = elements;
  const { logo, lightSwitch } = elements;
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  const wall = document.createElement("canvas");
  const wallContext = wall.getContext("2d");
  if (!gl || !wallContext || !("roundRect" in wallContext)) {
    container.toggleAttribute("data-fallback", true);
    return { setView() {}, dispose() {} };
  }

  const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  let isStill = motionQuery.matches;
  const palette = readStagePalette();
  const painter = createWallPainter(wallContext, palette);
  const startedAt = performance.now();
  let renderer: RoomRenderer | null = null;
  let geometry: StageGeometry | null = null;
  let view: StageView | null = null;
  let previousView: StageView | null = null;
  let changedAt = 0;
  let viewVersion = 0;
  let paintedState = "";
  let darkness = isDarkTheme() ? 1 : 0;
  let drawnCameraX = 0;
  let drawnDarkness = 0;
  /** 메인의 두 커서에서 본인 커서로 바뀐 비율. */
  let ownRatio = 0;
  let animationFrame = 0;

  const getTime = () => (performance.now() - startedAt) / 1000;

  function resize() {
    const { clientWidth, clientHeight } = container;
    if (!clientWidth || !clientHeight) return;
    geometry = createStageGeometry(
      clientWidth,
      clientHeight,
      floorMarker.offsetTop,
    );
    const { pixelRatio } = geometry;
    const [wallWidth, wallHeight] = getWallTextureSize(geometry);
    canvas.width = Math.round(clientWidth * pixelRatio);
    canvas.height = Math.round(clientHeight * pixelRatio);
    wall.width = wallWidth;
    wall.height = wallHeight;
    paintedState = "";
  }

  function getTransition(time: number) {
    if (!previousView || isStill) return 1;
    return ease((time - changedAt) / TRANSITION_SECONDS);
  }

  function placeCursors(
    currentView: StageView,
    screen: Rect,
    loopTime: number,
    cameraX: number,
    currentGeometry: StageGeometry,
  ) {
    const { unit, width } = currentGeometry;
    const isMain = currentView.step === "main";
    const headline = painter.measureHeadline(screen);
    const ownPoint = getOwnCursorPoint(currentView, screen, currentGeometry);
    const cursors = [
      {
        element: hostCursor,
        isOwn: currentView.isHost,
        point: getHostCursorPoint(loopTime, screen, headline, unit, isStill),
        exampleName: STAGE_HOST_NAME,
        roleName: "호스트",
      },
      {
        element: guestCursor,
        isOwn: !currentView.isHost,
        point: getGuestCursorPoint(loopTime, screen, unit, isStill),
        exampleName: STAGE_GUEST_NAME,
        roleName: "게스트",
      },
    ];
    for (const { element, isOwn, point, exampleName, roleName } of cursors) {
      const target: Point = isOwn
        ? [
            mix(point[0], ownPoint[0], ownRatio),
            mix(point[1], ownPoint[1], ownRatio),
          ]
        : point;
      const [x, y] = projectToScreen(currentGeometry, target, cameraX);
      const name =
        isOwn && !isMain
          ? currentView.nickname.trim() || roleName
          : exampleName;
      const label = element.querySelector("span");
      if (label && label.textContent !== name) label.textContent = name;
      element.style.visibility =
        !isOwn && ownRatio > 0.02 ? "hidden" : "visible";
      element.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      element.toggleAttribute(
        "data-flipped",
        x + element.offsetWidth > width - 8,
      );
    }
  }

  /** 아바타 버튼의 위치와 크기를 CSS 변수로 전달하는 함수. */
  function placeAvatar(
    currentView: StageView,
    screen: Rect,
    transition: number,
    cameraX: number,
    currentGeometry: StageGeometry,
  ) {
    const isEntering = currentView.step === "identity";
    const isLeaving = previousView?.step === "identity" && transition < 1;
    const direction = previousView
      ? getStepDirection(previousView, currentView)
      : 1;
    const slide = isEntering
      ? direction * (1 - transition)
      : -direction * transition;
    const isVisible = (isEntering || isLeaving) && Math.abs(slide) <= 0.38;
    container.style.setProperty(
      "--avatar-visibility",
      isVisible ? "visible" : "hidden",
    );
    if (!isVisible) return;

    const { isHost } = currentView;
    const centerX = screen.x + screen.width * (0.5 + slide);
    const centerY = screen.y + screen.height * 0.54;
    const radius = screen.height * (isHost ? 0.185 : 0.2);
    const project = (y: number) =>
      projectToScreen(currentGeometry, [centerX, y], cameraX);
    const [x, y] = project(centerY);
    const size = Math.abs(project(centerY + radius)[1] - y) * 2;
    container.style.setProperty("--avatar-size", `${size.toFixed(2)}px`);
    container.style.setProperty("--avatar-x", `${(x - size / 2).toFixed(2)}px`);
    container.style.setProperty("--avatar-y", `${(y - size / 2).toFixed(2)}px`);
  }

  /** 서비스명과 스위치를 벽의 곡면과 원근에 맞춰 배치하는 함수. */
  function placeHeader(cameraX: number, currentGeometry: StageGeometry) {
    const { unit } = currentGeometry;
    for (const element of [logo, lightSwitch]) {
      const x = element.offsetLeft + element.offsetWidth / 2;
      const y = element.offsetTop + element.offsetHeight / 2;
      const [wallX, wallY] = projectToWall(currentGeometry, [x, y]);
      const project = (offset: number) =>
        projectToScreen(
          currentGeometry,
          [wallX + offset * unit, wallY],
          cameraX,
        );
      const [centerX, centerY] = project(0);
      const [leftX, leftY] = project(-50);
      const [rightX, rightY] = project(50);
      const slope = (rightY - leftY) / (rightX - leftX);
      element.style.transform = `translate(${(centerX - x).toFixed(2)}px, ${(centerY - y).toFixed(2)}px) matrix(1, ${slope.toFixed(4)}, 0, 1, 0, 0)`;
    }
  }

  function render() {
    animationFrame = requestAnimationFrame(render);
    if (!renderer || !geometry || !view) return;
    isStill = motionQuery.matches;

    const time = getTime();
    const loopTime = isStill ? STILL_LOOP_TIME : time % STAGE_LOOP_SECONDS;
    const chatTime = isStill ? STILL_LOOP_TIME : time % STAGE_CHAT_SECONDS;
    // 좁은 화면에서는 바닥이 한쪽으로 기울어 보이므로 카메라를 가운데에 고정한다.
    const cameraX =
      isStill || geometry.isCompact ? 0 : CAMERA_SWAY * Math.sin(time * 0.19);
    const transition = getTransition(time);
    const isMain = view.step === "main";
    const windowRatio = mix(
      (previousView ?? view).step === "main" ? 1 : 0,
      isMain ? 1 : 0,
      transition,
    );
    const screen = getScreenRect(geometry, windowRatio);
    const selection = loopTime > 22 ? 0 : ease((loopTime - 1.3) / 1.3);
    const isCaretVisible =
      !isMain && time % CARET_BLINK_SECONDS < CARET_BLINK_SECONDS / 2;
    ownRatio += ((isMain ? 0 : 1) - ownRatio) * (isStill ? 1 : 0.09);
    const targetDarkness = isDarkTheme() ? 1 : 0;
    darkness =
      isStill || Math.abs(targetDarkness - darkness) < DARKNESS_SNAP
        ? targetDarkness
        : mix(darkness, targetDarkness, 0.12);

    placeCursors(view, screen, loopTime, cameraX, geometry);
    placeAvatar(view, screen, transition, cameraX, geometry);
    placeHeader(cameraX, geometry);

    // 벽면의 내용이 바뀐 프레임에만 텍스처를 다시 전송한다.
    const state = [
      viewVersion,
      transition.toFixed(3),
      selection.toFixed(3),
      ...(isMain
        ? Object.values(getSharedScreenState(loopTime)).map((value) =>
            value.toFixed(4),
          )
        : []),
      isCaretVisible,
      isMain && getSentMessages(chatTime).length,
      isMain && getMessageTransition(chatTime).toFixed(3),
      isMain && getTypedMessage(chatTime),
      ...(isMain
        ? STAGE_FILES.map((file) => getFileProgress(file, loopTime).toFixed(3))
        : []),
    ].join();
    const isWallChanged = state !== paintedState;
    if (isWallChanged) {
      paintedState = state;
      painter.paint({
        geometry,
        screen,
        view,
        previousView,
        transition,
        loopTime,
        chatTime,
        isFirstChat: !isStill && time < STAGE_CHAT_SECONDS,
        selection,
        isCaretVisible,
      });
      renderer.uploadWall(wall);
    }
    // 직전 프레임과 같으면 다시 그리지 않는다. 배치 변경과 context 복구는 resize에서 벽면을 다시 전송한다.
    if (
      isWallChanged ||
      cameraX !== drawnCameraX ||
      darkness !== drawnDarkness
    ) {
      renderer.draw(geometry, screen, cameraX, darkness);
      drawnCameraX = cameraX;
      drawnDarkness = darkness;
    }
    // 첫 프레임 전의 canvas는 검은색이므로 그린 뒤에 무대의 요소를 표시한다.
    container.toggleAttribute("data-ready", true);
  }

  function startRenderer() {
    if (!gl) return;
    try {
      renderer = createRoomRenderer(gl, palette.wall);
      container.toggleAttribute("data-fallback", false);
      resize();
    } catch (error) {
      console.error(error);
      container.toggleAttribute("data-fallback", true);
    }
  }

  function handleContextLost(event: Event) {
    event.preventDefault();
    renderer = null;
    container.toggleAttribute("data-fallback", true);
    // 대체 화면의 아바타 배치를 사용하도록 무대에서 지정한 값을 지운다.
    for (const name of ["visibility", "size", "x", "y"])
      container.style.removeProperty(`--avatar-${name}`);
  }

  function handleFontsLoaded() {
    paintedState = "";
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  canvas.addEventListener("webglcontextlost", handleContextLost);
  canvas.addEventListener("webglcontextrestored", startRenderer);
  document.fonts.addEventListener("loadingdone", handleFontsLoaded);
  startRenderer();
  render();

  return {
    setView(nextView) {
      if (view && view.step !== nextView.step) {
        previousView = view;
        changedAt = getTime();
      }
      if (!view) ownRatio = nextView.step === "main" ? 0 : 1;
      view = nextView;
      viewVersion += 1;
    },
    dispose() {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      document.fonts.removeEventListener("loadingdone", handleFontsLoaded);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", startRenderer);
      renderer?.dispose();
      renderer = null;
    },
  };
}
