import {
  STAGE_CHAT_PLACEHOLDER,
  STAGE_FILES,
  STAGE_FILES_TITLE,
  STAGE_HEADLINE,
  STAGE_HOST_NAME,
  STAGE_MESSAGES,
  STAGE_SELECTED_TEXT,
  type StageFile,
  type StageMessage,
} from "@/lib/share-stage/content";
import {
  WALL_HEIGHT,
  getSidePanels,
  SIDE_GAP,
  type Rect,
  type StageGeometry,
} from "@/lib/share-stage/geometry";
import {
  drawCrownIcon,
  drawFileIcon,
  drawPersonIcon,
  fillRoundRect,
} from "@/lib/share-stage/icons";
import { clamp, ease, mix } from "@/lib/share-stage/math";
import type { StagePalette } from "@/lib/share-stage/palette";
import {
  drawBlueprint,
  drawChart,
  drawTrend,
  getHeadlinePlacement,
  getSharedScreen,
  getSharedScreenState,
} from "@/lib/share-stage/shared-screen";
import { getStepDirection, type StageView } from "@/lib/share-stage/view";

/** 예시 파일의 전송 상태를 처음으로 되돌리는 시각(초). */
const FILE_RESET_AT = 22.5;
/** 새 메시지가 올라오는 시간(초). */
const MESSAGE_SECONDS = 0.5;
/** 메시지를 입력하는 시간과 입력을 마치고 전송하기까지의 시간(초). */
const TYPING_SECONDS = 0.8;
const TYPING_PAUSE = 0.6;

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
  /** 예시 채팅이 반복되는 주기 안의 시각(초). */
  chatTime: number;
  /** 채팅의 첫 주기 여부. 첫 주기에는 이전 주기의 메시지를 표시하지 않는다. */
  isFirstChat: boolean;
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

/** 채널 페이지의 파일 목록과 같은 전송 상태 문구를 반환하는 함수. */
function getFileStatus(progress: number, isReceiving: boolean): string {
  if (progress === 1) return "다운로드 완료";
  if (progress > 0) return "다운로드 중";
  return isReceiving ? "다운로드 대기" : "다운로드 가능";
}

/** 현재 시각까지 전송된 예시 채팅 목록을 반환하는 함수. */
export function getSentMessages(chatTime: number): StageMessage[] {
  return STAGE_MESSAGES.filter((message) => message.sentAt <= chatTime);
}

/** 가장 최근 메시지가 올라오는 동작의 0~1 진행률을 반환하는 함수. */
export function getMessageTransition(chatTime: number): number {
  const latest = getSentMessages(chatTime).at(-1);
  return latest ? clamp((chatTime - latest.sentAt) / MESSAGE_SECONDS) : 1;
}

/** 본인의 다음 메시지 중 입력칸에 입력된 부분을 반환하는 함수. */
export function getTypedMessage(chatTime: number): string {
  const next = STAGE_MESSAGES[getSentMessages(chatTime).length];
  if (!next || next.sender) return "";
  const progress = 1 - (next.sentAt - chatTime - TYPING_PAUSE) / TYPING_SECONDS;
  return next.body.slice(0, Math.ceil(clamp(progress) * next.body.length));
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
    const placement = getHeadlinePlacement(screen);
    setFont(100, 650);
    const maxWidth = Math.max(
      ...STAGE_HEADLINE.map((line) => context.measureText(line).width),
    );
    const fontSize = Math.min(
      screen.width * placement.size,
      (screen.width * 82) / maxWidth,
      (screen.height * 0.5) / lineCount,
    );
    const centerX = screen.x + screen.width / 2;
    const baselines = STAGE_HEADLINE.map(
      (_, index) =>
        screen.y +
        screen.height * placement.center +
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
    const headingPosition = isTitleStep ? 0.3 : 0.125;
    const descriptionSize = (isCompact ? 23 : 25) * scale;

    const heading = fitText(
      view.heading,
      headingSize * scale,
      maxWidth,
      600,
      0.8,
    );
    const minHeadingY =
      screen.y + heading.size * (1.4 + (heading.rows.length - 1) * 0.61);
    const lastHeadingY = drawFittedText(
      heading,
      centerX,
      Math.max(screen.y + screen.height * headingPosition, minHeadingY),
      600,
      palette.print,
    );

    drawFittedText(
      fitText(view.description, descriptionSize, maxWidth, 500, 0),
      centerX,
      lastHeadingY + descriptionSize * 1.75,
      500,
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

  /** 호스트가 공유 중인 화면을 그리고, 화면이 바뀌면 다음 화면을 옆에서 밀어 넣는 함수. */
  function drawSharedScreen({
    geometry,
    screen,
    loopTime,
    selection,
  }: WallFrame) {
    const state = getSharedScreenState(loopTime);
    const { index, previousIndex, transition, reveal } = state;
    const draw = (screenIndex: number, progress: number) => {
      const { kind } = getSharedScreen(screenIndex);
      drawBlueprint(context, palette, screen, kind, geometry.unit);
      if (kind === "headline") drawHeadline(screen, selection);
      else if (kind === "chart") drawChart(context, palette, screen, progress);
      else drawTrend(context, palette, screen, progress);
    };
    context.save();
    if (transition < 1) {
      context.save();
      context.translate(-screen.width * transition, 0);
      draw(previousIndex, 1);
      context.restore();
      context.translate(screen.width * (1 - transition), 0);
    }
    draw(index, reveal);
    context.restore();
  }

  function drawScreenContent(frame: WallFrame, view: StageView) {
    context.textAlign = "center";
    if (view.step === "main") drawSharedScreen(frame);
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

  /** 파일 목록의 다운로드 버튼을 그리는 함수. 다운로드할 수 없는 파일은 흐리게 표시한다. */
  function drawDownloadButton(
    x: number,
    y: number,
    size: number,
    isReady: boolean,
  ) {
    fillRoundRect(context, x, y, size, size, size * 0.25, palette.bubble);
    context.save();
    context.translate(x + size / 2, y + size / 2);
    context.scale(size / 28, size / 28);
    context.globalAlpha = isReady ? 1 : 0.35;
    context.strokeStyle = palette.onWall;
    context.lineWidth = 1.6;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(0, -6);
    context.lineTo(0, 2.5);
    context.moveTo(-3.5, -1);
    context.lineTo(0, 2.5);
    context.lineTo(3.5, -1);
    context.moveTo(-6, 3);
    context.lineTo(-6, 6);
    context.lineTo(6, 6);
    context.lineTo(6, 3);
    context.stroke();
    context.restore();
  }

  function drawFiles({ geometry, screen, loopTime }: WallFrame) {
    const { isCompact, unit } = geometry;
    const [panel] = getSidePanels(geometry, screen);
    if (isCompact) {
      const iconWidth = 20 * unit;
      const iconGap =
        (panel.width - iconWidth * STAGE_FILES.length) /
        (STAGE_FILES.length + 1);
      const y = panel.y + (panel.height - 36.5 * unit) / 2;
      STAGE_FILES.forEach((file, index) => {
        const x = panel.x + iconGap + index * (iconWidth + iconGap);
        const progress = getFileProgress(file, loopTime);
        drawFileIcon(context, palette, file.kind, x, y, iconWidth);
        drawProgress(x, y + 33 * unit, iconWidth, 3.5 * unit, progress);
      });
      return;
    }

    const inset = 20 * unit;
    const x = panel.x + inset;
    const width = panel.width - inset * 2;
    const nameX = x + 38 * unit;
    const buttonSize = 28 * unit;
    const buttonX = x + width - buttonSize;
    const headerHeight = Math.min(52 * unit, panel.height * 0.17);
    const height =
      (panel.height - headerHeight - 6 * unit) / STAGE_FILES.length;
    // 높이가 낮은 창에서는 전송 상태를 생략한다.
    const hasStatus = height > 60 * unit;
    const isReceiving = STAGE_FILES.some((file) => {
      const progress = getFileProgress(file, loopTime);
      return progress > 0 && progress < 1;
    });
    context.textAlign = "left";
    setFont(17 * unit, 600, -0.02);
    fillText(
      STAGE_FILES_TITLE,
      x,
      panel.y + headerHeight / 2 + 7 * unit,
      palette.onWall,
    );
    STAGE_FILES.forEach((file, index) => {
      const y = panel.y + headerHeight + index * height;
      const centerY = y + height / 2;
      const progress = getFileProgress(file, loopTime);
      if (index > 0) {
        context.fillStyle = palette.bubble;
        context.fillRect(x, y - unit / 2, width, unit);
      }
      drawFileIcon(
        context,
        palette,
        file.kind,
        x,
        centerY - 17 * unit,
        25 * unit,
      );
      setFont(15 * unit, 500, -0.01);
      fillText(file.name, nameX, centerY - (hasStatus ? 6 : 1) * unit, palette.onWall);
      setFont(12.5 * unit, 500, -0.02);
      if (hasStatus) {
        context.globalAlpha = 0.55;
        fillText(
          getFileStatus(progress, isReceiving),
          nameX,
          centerY + 12 * unit,
          palette.onWallMuted,
        );
        context.globalAlpha = 1;
      }
      drawProgress(
        nameX,
        centerY + (hasStatus ? 21 : 10) * unit,
        buttonX - 12 * unit - nameX,
        3 * unit,
        progress,
      );
      drawDownloadButton(
        buttonX,
        centerY - buttonSize / 2,
        buttonSize,
        progress === 1 || (progress === 0 && !isReceiving),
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
    const fontSize = (isCompact ? 12 : 15) * unit;
    // 이름, 아이콘과 말풍선 위치의 배율
    const scale = (isCompact ? 0.8 : 1) * unit;
    const height = fontSize * 2.25;
    const padding = (isCompact ? 11 : 13) * unit;
    const radius = 9 * scale;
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
        palette.accentBright,
      );
      fillText(body, left + padding, y + height * 0.64, palette.print);
      return;
    }

    const left = x + 40 * scale;
    const top = y + 19 * scale;
    drawPersonIcon(context, palette, x, y + 21 * scale, 32 * scale);
    if (sender === STAGE_HOST_NAME)
      drawCrownIcon(
        context,
        palette,
        x + 7.5 * scale,
        y + 9 * scale,
        17 * scale,
      );
    fillRoundRect(context, left, top, bodyWidth, height, radius, palette.bubble);
    fillText(body, left + padding, top + height * 0.64, palette.onWallMuted);
    setFont(14 * scale, 600, 0);
    fillText(sender, left + unit, y + 11 * scale, palette.onWallMuted);
  }

  /** 채널 페이지와 같은 채팅 입력칸과 전송 버튼을 그리는 함수. */
  function drawComposer(
    { x, y, width, height }: Rect,
    unit: number,
    text: string,
  ) {
    const inputWidth = width - height - 6 * unit;
    fillRoundRect(context, x, y, inputWidth, height, 8 * unit, palette.bubble);
    context.textAlign = "left";
    setFont(15 * unit, 500, -0.03);
    fillText(
      text || STAGE_CHAT_PLACEHOLDER,
      x + 11 * unit,
      y + height * 0.63,
      text ? palette.onWall : palette.onWallMuted,
    );

    const buttonX = x + width - height;
    const color = text ? palette.accent : palette.track;
    fillRoundRect(context, buttonX, y, height, height, 8 * unit, color);
    context.save();
    context.translate(buttonX + height / 2, y + height / 2);
    context.scale(unit, unit);
    context.strokeStyle = palette.onWall;
    context.lineWidth = 1.7;
    context.lineJoin = "round";
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(-7, -6.5);
    context.lineTo(8, 0);
    context.lineTo(-7, 6.5);
    context.lineTo(-4.5, 0);
    context.closePath();
    context.moveTo(-4.5, 0);
    context.lineTo(8, 0);
    context.stroke();
    context.restore();
  }

  function drawMessages({ geometry, screen, chatTime, isFirstChat }: WallFrame) {
    const { isCompact, unit } = geometry;
    const [, panel] = getSidePanels(geometry, screen);
    const padding = (isCompact ? 11 : 17) * unit;
    const top = isCompact
      ? panel.y + 6 * unit
      : panel.y + SIDE_GAP * unit;
    const area: Rect = {
      x: panel.x + padding,
      y: top,
      width: panel.width - padding * 2,
      height: panel.y + panel.height - SIDE_GAP * unit - top,
    };
    const composerHeight = 40 * unit;
    const listHeight = isCompact
      ? 48 * unit
      : area.height - composerHeight - SIDE_GAP * unit;
    const getHeight = (message: StageMessage) =>
      (message.sender ? 77 : 54) * (isCompact ? 0.8 : 1) * unit;
    const count = STAGE_MESSAGES.length;

    /** 마지막 메시지의 순번을 기준으로 화면을 채우는 메시지별 y 좌표를 계산하는 함수. */
    const getLayout = (lastIndex: number) => {
      const indexes: number[] = [];
      let total = 0;
      for (let step = 0; step < count; step++) {
        const index = (lastIndex - step + count) % count;
        const height = getHeight(STAGE_MESSAGES[index]);
        if (total + height > listHeight + 14 * unit) break;
        indexes.unshift(index);
        total += height;
      }
      const gap =
        (listHeight + 14 * unit - total) / Math.max(indexes.length - 0.5, 1);
      let y = area.y;
      return new Map(
        indexes.map((index) => {
          const top = y;
          y += getHeight(STAGE_MESSAGES[index]) + gap;
          return [index, top];
        }),
      );
    };

    // 새 메시지가 오면 이전 배치에서 다음 배치로 함께 올라간다.
    const lastIndex = getSentMessages(chatTime).length - 1;
    const previous = getLayout((lastIndex - 1 + count) % count);
    const current = getLayout(lastIndex);
    const transition = getMessageTransition(chatTime);
    const progress = ease(transition / 0.8);
    context.save();
    context.beginPath();
    context.rect(
      panel.x,
      area.y - 4 * unit,
      panel.width,
      listHeight + 8 * unit,
    );
    context.clip();
    for (const index of new Set([...previous.keys(), ...current.keys()])) {
      const message = STAGE_MESSAGES[index];
      const from = previous.get(index) ?? (current.get(index) ?? 0) + 14 * unit;
      const to = current.get(index) ?? area.y - getHeight(message);
      if (progress === 1 && !current.has(index)) continue;
      if (isFirstChat && index > lastIndex) continue;
      // 모바일에서는 이름이 없는 본인 메시지를 화면의 세로 가운데에 맞춘다.
      const offset = isCompact && !message.sender ? 8 * unit : 0;
      const y = mix(from, to, progress) + offset;
      context.save();
      // 새 메시지는 목록이 올라간 자리에 서서히 나타난다.
      if (index === lastIndex)
        context.globalAlpha = ease((transition - 0.35) / 0.65);
      drawMessage(message, area.x, y, area.width, geometry);
      context.restore();
    }
    context.restore();
    if (isCompact) return;

    drawComposer(
      {
        x: area.x - 6 * unit,
        y: area.y + area.height - composerHeight,
        width: area.width + 6 * unit,
        height: composerHeight,
      },
      unit,
      getTypedMessage(chatTime),
    );
  }

  /** 창 이름과 최소화, 최대화, 닫기 버튼이 있는 창 표시줄을 그리는 함수. */
  function drawTitleBar(
    { x, y, width }: Rect,
    height: number,
    unit: number,
    name: string,
  ) {
    const half = 5 * unit;
    const centerY = y - height / 2;
    const getButtonX = (index: number) => x + width - (20 + index * 32) * unit;
    const [closeX, maximizeX, minimizeX] = [0, 1, 2].map(getButtonX);
    context.fillStyle = palette.titleBar;
    context.fillRect(x, y - height, width, height);
    context.fillStyle = palette.paperLine;
    context.fillRect(x, y - unit, width, unit);
    context.textAlign = "left";
    setFont(13 * unit, 500, 0);
    fillText(name, x + 14 * unit, centerY + 4.5 * unit, palette.print);
    context.strokeStyle = palette.print;
    context.lineWidth = 1.1 * unit;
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
    context.rect(
      screen.x,
      screen.y - titleBarHeight,
      screen.width,
      screen.height + titleBarHeight,
    );
    context.clip();
    const { index } = getSharedScreenState(frame.loopTime);
    drawTitleBar(screen, titleBarHeight, unit, getSharedScreen(index).name);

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
      context.clearRect(0, 0, wallWidth, WALL_HEIGHT);
      const isLeavingMain =
        frame.previousView?.step === "main" && frame.transition < 1;
      // 목록과 채팅 화면이 접히는 동안에도 내용을 유지한다.
      if (frame.view.step === "main" || isLeavingMain) {
        drawFiles(frame);
        drawMessages(frame);
      }
      drawScreen(frame);
    },
  };
}
