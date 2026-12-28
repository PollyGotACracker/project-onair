import {
  STAGE_FILES,
  STAGE_HEADLINE,
  STAGE_HOST_NAME,
  STAGE_MESSAGES,
  STAGE_SELECTED_TEXT,
  type StageFile,
  type StageMessage,
} from "@/lib/share-stage/content";
import {
  WALL_HEIGHT,
  type Rect,
  type StageGeometry,
} from "@/lib/share-stage/geometry";
import {
  drawCrownIcon,
  drawFileIcon,
  drawPersonIcon,
  fillRoundRect,
} from "@/lib/share-stage/icons";
import { clamp } from "@/lib/share-stage/math";
import type { StagePalette } from "@/lib/share-stage/palette";
import { getStepDirection, type StageView } from "@/lib/share-stage/view";

/** 예시 파일의 전송 상태를 처음으로 되돌리는 시각(초). */
const FILE_RESET_AT = 22.5;
const MAX_VISIBLE_MESSAGES = 3;

/** 벽면에 그릴 한 순간의 상태 타입. */
export interface WallFrame {
  geometry: StageGeometry;
  screen: Rect;
  view: StageView;
  previousView: StageView | null;
  /** 이전 단계에서 현재 단계로 이동한 비율. */
  transition: number;
  /** 메인 화면의 반복 주기 안에서의 시각(초). */
  loopTime: number;
  /** 메인 문구가 선택된 비율. */
  selection: number;
  isCaretVisible: boolean;
}

/** 메인 문구의 글자 크기와 선택 영역의 위치 타입. */
export interface HeadlineLayout {
  fontSize: number;
  centerX: number;
  width: number;
  baselines: number[];
  selectedX: number;
  selectedY: number;
  selectedWidth: number;
}

interface FittedText {
  size: number;
  rows: string[];
}

/** 벽면의 스크린, 파일, 채팅을 2D 캔버스에 그리는 도구 타입. */
export interface WallPainter {
  measureHeadline(screen: Rect): HeadlineLayout;
  paint(frame: WallFrame): void;
}

/** 예시 파일의 전송 진행률을 반환하는 함수. */
export function getFileProgress(file: StageFile, loopTime: number): number {
  if (loopTime > FILE_RESET_AT) return file.startsAt < 0 ? 1 : 0;
  return clamp((loopTime - file.startsAt) / file.duration);
}

/** 현재 시각까지 전송된 예시 채팅 목록을 반환하는 함수. */
export function getSentMessages(loopTime: number): StageMessage[] {
  return STAGE_MESSAGES.filter((message) => message.sentAt <= loopTime);
}

/** 긴 문장을 두 줄로 나누는 함수. 가운데에 가까운 공백이 없으면 글자 수로 나눈다. */
function splitIntoTwoRows(text: string): string[] {
  const getLongerLength = (index: number) =>
    Math.max(index, text.length - index);
  const [nearestSpace] = [...text.matchAll(/ /g)]
    .map((match) => match.index)
    .sort((first, second) => getLongerLength(first) - getLongerLength(second));
  const splitAt =
    nearestSpace !== undefined &&
    getLongerLength(nearestSpace) < text.length * 0.68
      ? nearestSpace
      : Math.ceil(text.length / 2);
  return [text.slice(0, splitAt).trim(), text.slice(splitAt).trim()];
}

/** 벽면의 스크린, 파일, 채팅을 2D 캔버스에 그리는 도구를 생성하는 함수. */
export function createWallPainter(
  context: CanvasRenderingContext2D,
  palette: StagePalette,
): WallPainter {
  function setFont(size: number, weight: number, tracking = -0.04) {
    context.font = `${weight} ${size}px ${palette.font}`;
    context.letterSpacing = `${size * tracking}px`;
  }

  function fillText(text: string, x: number, y: number, color: string) {
    context.fillStyle = color;
    context.fillText(text, x, y);
  }

  /** 문장이 최대 폭에 들어가는 글자 크기를 반환하는 함수. */
  function getFittedSize(
    text: string,
    size: number,
    maxWidth: number,
    weight: number,
  ) {
    setFont(size, weight);
    return size * Math.min(1, maxWidth / context.measureText(text).width);
  }

  /** 한 줄로 표시할 때 최소 비율보다 작아지는 문장을 두 줄로 나누는 함수. */
  function fitText(
    text: string,
    size: number,
    maxWidth: number,
    weight: number,
    minRatio: number,
  ): FittedText {
    const singleRowSize = getFittedSize(text, size, maxWidth, weight);
    if (singleRowSize >= size * minRatio)
      return { size: singleRowSize, rows: [text] };
    const rows = splitIntoTwoRows(text);
    return {
      size: Math.min(
        ...rows.map((row) => getFittedSize(row, size, maxWidth, weight)),
      ),
      rows,
    };
  }

  /** 문장을 세로 가운데 기준으로 그리고 마지막 줄의 y 좌표를 반환하는 함수. */
  function drawFittedText(
    { size, rows }: FittedText,
    x: number,
    y: number,
    weight: number,
    color: string,
  ) {
    const getRowY = (index: number) =>
      y + (index - (rows.length - 1) / 2) * size * 1.22;
    setFont(size, weight);
    rows.forEach((row, index) => fillText(row, x, getRowY(index), color));
    return getRowY(rows.length - 1);
  }

  function measureHeadline(screen: Rect): HeadlineLayout {
    const lineCount = STAGE_HEADLINE.length;
    setFont(100, 650);
    const maxWidth = Math.max(
      ...STAGE_HEADLINE.map((line) => context.measureText(line).width),
    );
    const fontSize = Math.min(
      screen.width * 0.0865,
      (screen.width * 82) / maxWidth,
      (screen.height * 0.5) / lineCount,
    );
    const centerX = screen.x + screen.width / 2;
    const baselines = STAGE_HEADLINE.map(
      (_, index) =>
        screen.y +
        screen.height * 0.5 +
        fontSize * (0.36 + (index - (lineCount - 1) / 2) * 1.28),
    );
    const selectedLine = Math.max(
      0,
      STAGE_HEADLINE.findIndex((line) => line.includes(STAGE_SELECTED_TEXT)),
    );
    const line = STAGE_HEADLINE[selectedLine];
    const selectedAt = line.indexOf(STAGE_SELECTED_TEXT);

    setFont(fontSize, 650);
    const measure = (text: string) => context.measureText(text).width;
    return {
      fontSize,
      centerX,
      width: (maxWidth * fontSize) / 100,
      baselines,
      selectedX:
        centerX -
        measure(line) / 2 +
        (selectedAt > 0 ? measure(line.slice(0, selectedAt)) : 0),
      selectedY: baselines[selectedLine],
      selectedWidth: selectedAt < 0 ? 0 : measure(STAGE_SELECTED_TEXT),
    };
  }

  function drawHeadline(screen: Rect, selection: number) {
    const headline = measureHeadline(screen);
    const { fontSize, selectedX, selectedY, selectedWidth } = headline;
    if (selection > 0) {
      context.fillStyle = palette.selection;
      context.fillRect(
        selectedX - fontSize * 0.03,
        selectedY - fontSize * 0.93,
        (selectedWidth + fontSize * 0.06) * selection,
        fontSize * 1.2,
      );
    }
    setFont(fontSize, 650);
    STAGE_HEADLINE.forEach((line, index) =>
      fillText(
        line,
        headline.centerX,
        headline.baselines[index],
        palette.print,
      ),
    );
  }

  /** 채널 이름과 닉네임 단계의 제목과 입력 내용을 그리는 함수. */
  function drawInputStep(
    { geometry, screen, isCaretVisible }: WallFrame,
    view: StageView,
  ) {
    const { isCompact } = geometry;
    const isTitleStep = view.step === "title";
    const centerX = screen.x + screen.width / 2;
    const maxWidth = screen.width * 0.86;
    const scale = isCompact
      ? Math.min(screen.width / 560, screen.height / 400)
      : screen.width / 1224;
    const headingSize = isTitleStep
      ? isCompact
        ? 32
        : 46
      : isCompact
        ? 29
        : 40;
    const valueSize = isTitleStep
      ? isCompact
        ? 62
        : 108
      : isCompact
        ? 46
        : 74;
    const headingPosition = isTitleStep ? 0.32 : view.isHost ? 0.125 : 0.15;

    const heading = fitText(
      view.heading,
      headingSize * scale,
      maxWidth,
      600,
      0.8,
    );
    const minHeadingY =
      screen.y + heading.size * (1.4 + (heading.rows.length - 1) * 0.61);
    drawFittedText(
      heading,
      centerX,
      Math.max(screen.y + screen.height * headingPosition, minHeadingY),
      600,
      palette.print,
    );

    const value = isTitleStep ? view.title : view.nickname;
    const text = fitText(
      value || (isTitleStep ? "채널 이름" : "닉네임"),
      valueSize * scale,
      maxWidth,
      650,
      isTitleStep ? 0.55 : 0,
    );
    const lastRowY = drawFittedText(
      text,
      centerX,
      screen.y + screen.height * (isTitleStep ? 0.65 : 0.9),
      650,
      value ? palette.print : palette.placeholder,
    );
    if (!value || !isCaretVisible) return;

    const lastRow = text.rows[text.rows.length - 1];
    const lastRowWidth = context.measureText(lastRow).width;
    context.fillStyle = palette.accent;
    context.fillRect(
      centerX + lastRowWidth / 2 + text.size * 0.05,
      lastRowY - text.size * 0.8,
      Math.max(2, text.size * 0.045),
      text.size * 0.98,
    );
  }

  function drawScreenContent(frame: WallFrame, view: StageView) {
    context.textAlign = "center";
    if (view.step === "main") drawHeadline(frame.screen, frame.selection);
    else drawInputStep(frame, view);
  }

  function drawProgress(
    x: number,
    y: number,
    width: number,
    height: number,
    progress: number,
  ) {
    fillRoundRect(context, x, y, width, height, height / 2, palette.track);
    if (progress <= 0) return;
    fillRoundRect(
      context,
      x,
      y,
      Math.max(height, width * progress),
      height,
      height / 2,
      progress < 1 ? palette.accentBright : palette.onWall,
    );
  }

  function drawFiles({ geometry, screen, loopTime }: WallFrame) {
    const { isCompact, unit, titleBarHeight } = geometry;
    if (isCompact) {
      const y = screen.y + screen.height + 20 * unit;
      STAGE_FILES.forEach((file, index) => {
        const x = screen.x + (4 + index * 46) * unit;
        const width = 28 * unit;
        const progress = getFileProgress(file, loopTime);
        drawFileIcon(context, palette, file.kind, x, y + 8 * unit, width);
        drawProgress(x, y + 51 * unit, width, 4 * unit, progress);
        context.textAlign = "center";
        setFont(13 * unit, 600, -0.02);
        fillText(file.name, x + width / 2, y + 71 * unit, palette.onWall);
      });
      return;
    }

    const width = 204 * unit;
    const x = screen.x - 34 * unit - width;
    const centerY = screen.y + (screen.height - titleBarHeight) / 2;
    const top = Math.max(centerY - 80 * unit, 84 * unit);
    const textX = x + 44 * unit;
    STAGE_FILES.forEach((file, index) => {
      const y = top + index * 58 * unit;
      const progress = getFileProgress(file, loopTime);
      drawFileIcon(context, palette, file.kind, x, y, 30 * unit);
      context.textAlign = "left";
      setFont(18 * unit, 600, -0.025);
      fillText(file.name, textX, y + 17 * unit, palette.onWall);
      drawProgress(
        textX,
        y + 30 * unit,
        width - 44 * unit,
        4 * unit,
        progress,
      );
    });
  }

  function drawMessage(
    { sender, body }: StageMessage,
    x: number,
    y: number,
    width: number,
    { isCompact, unit }: StageGeometry,
  ) {
    const fontSize = (isCompact ? 15 : 18) * unit;
    const height = fontSize * 2.25;
    const padding = (isCompact ? 11 : 13) * unit;
    const radius = 9 * unit;
    context.textAlign = "left";
    setFont(fontSize, 500, -0.025);
    const bodyWidth = context.measureText(body).width + padding * 2;

    if (!sender) {
      const left = x + width - bodyWidth;
      fillRoundRect(
        context,
        left,
        y,
        bodyWidth,
        height,
        radius,
        palette.accent,
      );
      fillText(body, left + padding, y + height * 0.64, "#fff");
      return;
    }

    const left = x + 40 * unit;
    const top = y + 19 * unit;
    drawPersonIcon(context, palette, x, y + 21 * unit, 32 * unit);
    if (sender === STAGE_HOST_NAME)
      drawCrownIcon(context, palette, x + 7.5 * unit, y + 9 * unit, 17 * unit);
    fillRoundRect(context, left, top, bodyWidth, height, radius, palette.bubble);
    fillText(body, left + padding, top + height * 0.64, palette.onWall);
    setFont(14 * unit, 600, 0);
    fillText(sender, left + unit, y + 11 * unit, palette.onWallMuted);
  }

  function drawMessages({ geometry, screen, loopTime }: WallFrame) {
    const { isCompact, unit, titleBarHeight } = geometry;
    const centerY = screen.y + (screen.height - titleBarHeight) / 2;
    const halfWidth = (screen.width - 20 * unit) / 2;
    const area: Rect = isCompact
      ? {
          x: screen.x + halfWidth + 10 * unit,
          y: screen.y + screen.height + 16 * unit,
          width: halfWidth + 8 * unit,
          height: 80 * unit,
        }
      : {
          x: screen.x + screen.width + 34 * unit,
          y: Math.max(centerY - 104 * unit, 72 * unit),
          width: 204 * unit,
          height: 212 * unit,
        };
    const getHeight = (message: StageMessage) =>
      (message.sender ? 77 : 54) * unit;
    const getTotalHeight = (messages: StageMessage[]) =>
      messages.reduce((total, message) => total + getHeight(message), 0);

    let messages = getSentMessages(loopTime).slice(-MAX_VISIBLE_MESSAGES);
    while (messages.length > 1 && getTotalHeight(messages) > area.height)
      messages = messages.slice(1);

    let y = area.y;
    for (const message of messages) {
      const offset = isCompact && !message.sender ? 19 * unit : 0;
      drawMessage(message, area.x, y + offset, area.width, geometry);
      y += getHeight(message);
    }
  }

  /** 최소화, 최대화, 닫기 버튼이 있는 창 표시줄을 그리는 함수. */
  function drawTitleBar({ x, y, width }: Rect, height: number, unit: number) {
    const half = 5 * unit;
    const centerY = y - height / 2;
    const getButtonX = (index: number) => x + width - (20 + index * 32) * unit;
    const [closeX, maximizeX, minimizeX] = [0, 1, 2].map(getButtonX);
    context.fillStyle = palette.titleBar;
    context.fillRect(x, y - height, width, height);
    context.strokeStyle = palette.print;
    context.lineWidth = 1.3 * unit;
    context.beginPath();
    context.moveTo(closeX - half, centerY - half);
    context.lineTo(closeX + half, centerY + half);
    context.moveTo(closeX + half, centerY - half);
    context.lineTo(closeX - half, centerY + half);
    context.rect(maximizeX - half, centerY - half, half * 2, half * 2);
    context.moveTo(minimizeX - half, centerY);
    context.lineTo(minimizeX + half, centerY);
    context.stroke();
  }

  function drawScreen(frame: WallFrame) {
    const { geometry, screen, view, previousView, transition } = frame;
    const { unit } = geometry;
    const titleBarHeight = screen.y - geometry.marginTop;
    context.save();
    context.beginPath();
    context.roundRect(
      screen.x,
      screen.y - titleBarHeight,
      screen.width,
      screen.height + titleBarHeight,
      8 * unit,
    );
    context.clip();
    drawTitleBar(screen, titleBarHeight, unit);

    context.beginPath();
    context.rect(screen.x, screen.y, screen.width, screen.height);
    context.clip();
    context.fillStyle = palette.paper;
    context.fillRect(screen.x, screen.y, screen.width, screen.height);

    if (previousView && transition < 1) {
      const direction = getStepDirection(previousView, view);
      context.save();
      context.translate(-direction * screen.width * transition, 0);
      drawScreenContent(frame, previousView);
      context.restore();
      context.translate(direction * screen.width * (1 - transition), 0);
    }
    drawScreenContent(frame, view);
    context.restore();
  }

  return {
    measureHeadline,
    paint(frame) {
      const { canvas } = context;
      const { wallWidth } = frame.geometry;
      context.setTransform(
        canvas.width / wallWidth,
        0,
        0,
        canvas.height / WALL_HEIGHT,
        0,
        0,
      );
      context.fillStyle = palette.wall;
      context.fillRect(0, 0, wallWidth, WALL_HEIGHT);
      if (frame.view.step === "main") {
        drawFiles(frame);
        drawMessages(frame);
      }
      drawScreen(frame);
    },
  };
}
