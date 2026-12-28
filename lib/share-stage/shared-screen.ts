import type { Rect } from "@/lib/share-stage/geometry";
import { clamp, ease } from "@/lib/share-stage/math";
import type { StagePalette } from "@/lib/share-stage/palette";

/** 호스트가 공유하는 화면의 종류 타입. */
export type SharedScreenKind = "headline" | "chart" | "trend";

/** 공유 화면이 표시되는 순서와 창 이름. */
const SHARED_SCREENS: { kind: SharedScreenKind; name: string }[] = [
  { kind: "headline", name: "presentation.pptx" },
  { kind: "chart", name: "presentation.pptx" },
  { kind: "trend", name: "presentation.pptx" },
];

/** 반복 주기 안에서 다음 화면으로 바뀌는 시각(초). 마지막 전환은 주기가 끝날 때 완료된다. */
const CHANGE_TIMES = [8, 16, 23.4];
const CHANGE_SECONDS = 0.6;

/** 그래프 막대의 높이 비율. 마지막 막대를 강조한다. */
const BAR_VALUES = [0.38, 0.55, 0.47, 0.72, 1];
/** 그래프 칸의 안쪽 여백이 화면 폭에서 차지하는 비율. */
const PADDING_RATIO = 0.03;
/** 원그래프에서 각 항목이 차지하는 비율. */
const RING_VALUES = [0.58, 0.27, 0.15];

/** 선그래프 두 선의 높이 비율. 첫 번째 선을 강조한다. */
const TREND_VALUES = [
  [0.18, 0.3, 0.26, 0.48, 0.6, 0.56, 0.9],
  [0.34, 0.3, 0.42, 0.38, 0.46, 0.4, 0.5],
];

/** 현재 시각에 공유 중인 화면과 전환 상태 타입. */
export interface SharedScreenState {
  index: number;
  previousIndex: number;
  /** 이전 화면에서 현재 화면으로 이동한 비율. */
  transition: number;
  /** 그래프가 채워진 비율. */
  reveal: number;
}

/** 현재 시각에 공유 중인 화면의 상태를 계산하는 함수. */
export function getSharedScreenState(loopTime: number): SharedScreenState {
  const count = SHARED_SCREENS.length;
  const passed = CHANGE_TIMES.filter((time) => time <= loopTime).length;
  const elapsed = passed ? loopTime - CHANGE_TIMES[passed - 1] : Infinity;
  const index = passed % count;
  return {
    index,
    previousIndex: (index + count - 1) % count,
    transition: ease(elapsed / CHANGE_SECONDS),
    reveal: index === 0 ? 1 : ease((elapsed - 0.5) / 1.8),
  };
}

/** 순번에 해당하는 공유 화면의 종류와 창 이름을 반환하는 함수. */
export function getSharedScreen(index: number) {
  return SHARED_SCREENS[index];
}

/** 세로로 긴 화면인지 판별하는 함수. */
function isTallScreen({ width, height }: Rect): boolean {
  return height > width * 0.7;
}

/** 도면 위쪽 메뉴의 높이를 계산하는 함수. */
function getNavHeight({ width, height }: Rect): number {
  return Math.min(height * 0.115, width * 0.085);
}

/** 화면 비율에 따른 메인 문구의 글자 크기(화면 폭 대비)와 세로 가운데 위치(화면 높이 대비)를 반환하는 함수. */
export function getHeadlinePlacement(screen: Rect): {
  size: number;
  center: number;
} {
  if (isTallScreen(screen)) return { size: 0.17, center: 0.385 };
  const isFlat = screen.height < screen.width * 0.4;
  return { size: 0.11, center: isFlat ? 0.55 : 0.47 };
}

/** 도면에서 위쪽 메뉴와 바깥 여백을 뺀 내용 영역을 계산하는 함수. */
function getContentArea(screen: Rect): Rect {
  const { x, y, width, height } = screen;
  const margin = width * 0.03;
  const navHeight = getNavHeight(screen);
  return {
    x: x + margin,
    y: y + navHeight + margin,
    width: width - margin * 2,
    height: height - navHeight - margin * 2,
  };
}

/** 내용 영역을 넓은 칸과 좁은 칸으로 나눈 영역을 계산하는 함수. */
function getPanels(screen: Rect, isWideFirst: boolean): [Rect, Rect] {
  const area = getContentArea(screen);
  const gap = screen.width * 0.02;
  const narrowWidth = Math.min(area.height, area.width * 0.38);
  const wideWidth = area.width - narrowWidth - gap;
  return [
    {
      ...area,
      x: isWideFirst ? area.x : area.x + narrowWidth + gap,
      width: wideWidth,
    },
    {
      ...area,
      x: isWideFirst ? area.x + wideWidth + gap : area.x,
      width: narrowWidth,
    },
  ];
}

/** 칸에서 제목 자리와 안쪽 여백을 뺀 영역을 계산하는 함수. */
function getInnerArea(panel: Rect, screen: Rect): Rect {
  const padding = screen.width * PADDING_RATIO;
  const titleHeight = padding * 0.9;
  return {
    x: panel.x + padding,
    y: panel.y + padding + titleHeight,
    width: panel.width - padding * 2,
    height: panel.height - padding * 2 - titleHeight,
  };
}

/** 화면 구조를 베이지색 선으로 그린 설계 도면을 표시하는 함수. 칸의 윤곽은 굵게, 안쪽 요소는 가늘게 그린다. */
export function drawBlueprint(
  context: CanvasRenderingContext2D,
  palette: StagePalette,
  screen: Rect,
  kind: SharedScreenKind,
  unit: number,
): void {
  const { x, y, width, height } = screen;
  const area = getContentArea(screen);
  const right = area.x + area.width;
  const bottom = area.y + area.height;
  const outline = new Path2D();
  const detail = new Path2D();

  const addLine = (path: Path2D, startX: number, lineY: number, size: number) => {
    path.moveTo(startX, lineY);
    path.lineTo(startX + size, lineY);
  };
  const addBox = (path: Path2D, box: Rect) =>
    path.rect(box.x, box.y, box.width, box.height);
  /** 대각선 두 개로 이미지가 들어갈 자리를 나타낸다. */
  const addImage = (box: Rect) => {
    addBox(outline, box);
    detail.moveTo(box.x, box.y);
    detail.lineTo(box.x + box.width, box.y + box.height);
    detail.moveTo(box.x + box.width, box.y);
    detail.lineTo(box.x, box.y + box.height);
  };
  /** 길이가 줄어드는 세 줄로 글이 들어갈 자리를 나타낸다. */
  const addText = (textX: number, textY: number, size: number, step: number) =>
    [1, 0.8, 0.5].forEach((ratio, index) =>
      addLine(detail, textX, textY + step * index, size * ratio),
    );
  /** 제목 자리와 가로축이 있는 그래프 칸을 나타낸다. */
  const addChartPanel = (panel: Rect, hasAxis: boolean) => {
    const inner = getInnerArea(panel, screen);
    const padding = inner.x - panel.x;
    const titleY = panel.y + padding;
    const markWidth = padding * 0.55;
    addBox(outline, panel);
    addLine(detail, inner.x, titleY, inner.width * 0.3);
    for (let index = 1; index <= 2; index++)
      addLine(
        detail,
        inner.x + inner.width - markWidth * (index * 1.5 - 0.5),
        titleY,
        markWidth,
      );
    if (hasAxis)
      addLine(outline, inner.x, inner.y + inner.height, inner.width);
  };

  const navHeight = getNavHeight(screen);
  const navY = y + navHeight / 2;
  const iconSize = navHeight * 0.44;
  const buttonWidth = width * 0.09;
  addLine(outline, x, y + navHeight, width);
  addBox(outline, {
    x: area.x,
    y: navY - iconSize / 2,
    width: iconSize,
    height: iconSize,
  });
  for (let index = 0; index < 3; index++)
    addLine(
      detail,
      area.x + iconSize * 2 + index * width * 0.085,
      navY,
      width * 0.05,
    );
  addBox(outline, {
    x: right - buttonWidth,
    y: navY - iconSize / 2,
    width: buttonWidth,
    height: iconSize,
  });
  addLine(detail, right - buttonWidth * 0.7, navY, buttonWidth * 0.4);

  if (kind === "headline" && isTallScreen(screen)) {
    const rowHeight = height * 0.28;
    const rowY = bottom - rowHeight;
    const imageWidth = area.width * 0.42;
    const textX = area.x + imageWidth + width * 0.05;
    addImage({ x: area.x, y: rowY, width: imageWidth, height: rowHeight });
    addText(textX, rowY + rowHeight * 0.1, right - textX, rowHeight * 0.2);
    addBox(outline, {
      x: textX,
      y: bottom - rowHeight * 0.28,
      width: (right - textX) * 0.5,
      height: rowHeight * 0.28,
    });
  } else if (kind === "headline") {
    const gap = width * 0.02;
    const cardWidth = (area.width - gap * 3) / 4;
    const cardHeight = height * 0.11;
    const markSize = cardHeight * 0.44;
    const sideWidth = width * 0.19;
    // 낮은 화면에서는 문구와 겹치지 않도록 아래쪽 카드를 생략한다.
    const cardCount = height < width * 0.4 ? 0 : 4;
    const sideHeight = cardCount
      ? area.height - cardHeight - width * 0.03
      : area.height;
    const imageHeight = sideHeight * 0.64;
    for (const sideX of [area.x, right - sideWidth]) {
      addImage({ x: sideX, y: area.y, width: sideWidth, height: imageHeight });
      const textY = area.y + sideHeight * 0.76;
      addText(sideX, textY, sideWidth, sideHeight * 0.12);
    }
    for (let index = 0; index < cardCount; index++) {
      const cardX = area.x + index * (cardWidth + gap);
      const cardY = bottom - cardHeight;
      const markY = cardY + (cardHeight - markSize) / 2;
      const textX = cardX + markSize * 2;
      const textWidth = cardWidth - markSize * 2.6;
      addBox(outline, {
        x: cardX,
        y: cardY,
        width: cardWidth,
        height: cardHeight,
      });
      addBox(detail, {
        x: cardX + markSize * 0.6,
        y: markY,
        width: markSize,
        height: markSize,
      });
      addLine(detail, textX, markY + markSize * 0.15, textWidth);
      addLine(detail, textX, markY + markSize * 0.85, textWidth * 0.6);
    }
  } else if (kind === "chart") {
    const [bars, ring] = getPanels(screen, true);
    addChartPanel(bars, true);
    addChartPanel(ring, false);
  } else {
    const [chart, side] = getPanels(screen, false);
    addChartPanel(chart, true);
    addImage({ ...side, height: side.height * 0.7 });
    const textY = side.y + side.height * 0.8;
    addText(side.x, textY, side.width, side.height * 0.1);
  }

  context.save();
  context.strokeStyle = palette.blueprint;
  context.lineWidth = 1.3 * unit;
  context.stroke(outline);
  context.globalAlpha = 0.8;
  context.lineWidth = 0.9 * unit;
  context.stroke(detail);
  context.restore();
}

/** 막대그래프와 원그래프를 그릴 영역을 계산하는 함수. */
function getChartArea(screen: Rect): { bars: Rect; ring: Rect } {
  const [barPanel, ringPanel] = getPanels(screen, true);
  const ring = getInnerArea(ringPanel, screen);
  const size = Math.min(ring.width, ring.height);
  return {
    bars: getInnerArea(barPanel, screen),
    ring: {
      x: ring.x + (ring.width - size) / 2,
      y: ring.y + (ring.height - size) / 2,
      width: size,
      height: size,
    },
  };
}

/** 막대그래프에서 막대 윗면의 가운데 좌표와 막대의 폭을 계산하는 함수. */
export function getChartBar(
  screen: Rect,
  index: number,
): { x: number; y: number; width: number } {
  const { bars } = getChartArea(screen);
  // 첫 막대와 마지막 막대가 그래프의 양 끝에 맞도록 막대 사이의 간격을 정한다.
  const width = bars.width / (BAR_VALUES.length + (BAR_VALUES.length - 1) * 0.6);
  return {
    x: bars.x + width / 2 + index * width * 1.6,
    y: bars.y + bars.height * (1 - BAR_VALUES[index]),
    width,
  };
}

/** 막대그래프와 원그래프가 있는 발표 장을 그리는 함수. */
export function drawChart(
  context: CanvasRenderingContext2D,
  palette: StagePalette,
  screen: Rect,
  reveal: number,
): void {
  const { bars, ring } = getChartArea(screen);
  const bottom = bars.y + bars.height;
  BAR_VALUES.forEach((value, index) => {
    const bar = getChartBar(screen, index);
    const isLast = index === BAR_VALUES.length - 1;
    // 왼쪽 막대부터 차례로 올라온다.
    const progress = ease(clamp(reveal * 1.6 - index * 0.15));
    const height = bars.height * value * progress;
    context.fillStyle = isLast ? palette.accent : palette.print;
    context.globalAlpha = isLast ? 1 : 0.22;
    context.fillRect(bar.x - bar.width / 2, bottom - height, bar.width, height);
  });

  const thickness = ring.width * 0.14;
  let from = -Math.PI / 2;
  context.lineWidth = thickness;
  RING_VALUES.forEach((ratio, index) => {
    const to = from + ratio * reveal * Math.PI * 2;
    context.strokeStyle = index === 0 ? palette.accent : palette.print;
    context.globalAlpha = [1, 0.42, 0.18][index];
    context.beginPath();
    context.arc(
      ring.x + ring.width / 2,
      ring.y + ring.height / 2,
      (ring.width - thickness) / 2,
      from,
      to,
    );
    context.stroke();
    from = to;
  });
  context.globalAlpha = 1;
}

/** 선그래프가 왼쪽부터 그려지는 발표 장을 그리는 함수. */
export function drawTrend(
  context: CanvasRenderingContext2D,
  palette: StagePalette,
  screen: Rect,
  reveal: number,
): void {
  const bounds = getInnerArea(getPanels(screen, false)[0], screen);
  const { x: left, width: chartWidth, height: chartHeight } = bounds;
  const size = chartHeight / 0.62;
  const bottom = bounds.y + chartHeight;

  context.save();
  context.beginPath();
  context.rect(
    left - size * 0.03,
    screen.y,
    (chartWidth + size * 0.06) * reveal,
    screen.height,
  );
  context.clip();
  context.lineJoin = "round";
  context.lineCap = "round";
  // 강조하는 선이 위에 오도록 뒤에서부터 그린다.
  for (let index = TREND_VALUES.length - 1; index >= 0; index--) {
    const values = TREND_VALUES[index];
    const color = index === 0 ? palette.accent : palette.print;
    const points = values.map((value, order) => [
      left + (chartWidth * order) / (values.length - 1),
      bottom - chartHeight * value,
    ]);
    context.globalAlpha = index === 0 ? 1 : 0.35;
    context.strokeStyle = color;
    context.lineWidth = size * (index === 0 ? 0.012 : 0.009);
    context.beginPath();
    for (const [pointX, pointY] of points) context.lineTo(pointX, pointY);
    context.stroke();
  }
  context.restore();
  context.globalAlpha = 1;
}
