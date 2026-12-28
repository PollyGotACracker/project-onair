import type { StageFileKind } from "@/lib/share-stage/content";
import type { StagePalette } from "@/lib/share-stage/palette";

/** 호스트 왕관 아이콘의 크기와 SVG 경로. */
export const CROWN_ICON = {
  width: 40,
  height: 25,
  path: "M1 4.5 10.8 11.5 20 0 29.2 11.5 39 4.5 35.6 18.5H4.4ZM4.9 21H35.1V25H4.9Z",
};

type Context = CanvasRenderingContext2D;

/** 모서리가 둥근 사각형을 채우는 함수. */
export function fillRoundRect(
  context: Context,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  color: string,
): void {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

/** 호스트 왕관 아이콘을 그리는 함수. */
export function drawCrownIcon(
  context: Context,
  palette: StagePalette,
  x: number,
  y: number,
  width: number,
): void {
  const scale = width / CROWN_ICON.width;
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.fillStyle = palette.accentBright;
  context.fill(new Path2D(CROWN_ICON.path));
  context.restore();
}

/** 채팅의 사람 아이콘을 그리는 함수. */
export function drawPersonIcon(
  context: Context,
  palette: StagePalette,
  x: number,
  y: number,
  size: number,
): void {
  const centerX = x + size / 2;
  context.save();
  context.beginPath();
  context.arc(centerX, y + size / 2, size / 2, 0, Math.PI * 2);
  context.clip();
  context.fillStyle = palette.track;
  context.fillRect(x, y, size, size);
  context.fillStyle = palette.person;
  context.beginPath();
  context.arc(centerX, y + size * 0.4, size * 0.17, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.ellipse(
    centerX,
    y + size * 0.98,
    size * 0.33,
    size * 0.34,
    0,
    0,
    Math.PI * 2,
  );
  context.fill();
  context.restore();
}

function fillPolygon(context: Context, points: [number, number][]): void {
  context.beginPath();
  points.forEach(([x, y]) => context.lineTo(x, y));
  context.closePath();
  context.fill();
}

function drawPaper(context: Context, palette: StagePalette): void {
  context.fillStyle = palette.paper;
  context.beginPath();
  context.moveTo(4, 0);
  context.lineTo(30.8, 0);
  context.lineTo(44, 13.2);
  context.arcTo(44, 56.3, 40, 56.3, 4);
  context.arcTo(0, 56.3, 0, 52.3, 4);
  context.arcTo(0, 0, 4, 0, 4);
  context.closePath();
  context.fill();

  context.fillStyle = palette.paperFold;
  context.beginPath();
  context.moveTo(30.8, 0);
  context.lineTo(44, 13.2);
  context.arcTo(30.8, 13.2, 30.8, 10.2, 3);
  context.closePath();
  context.fill();
}

function drawDocumentContent(context: Context, palette: StagePalette): void {
  fillRoundRect(context, 9, 20, 26, 2.6, 1.3, palette.print);
  fillRoundRect(context, 9, 27, 26, 2.6, 1.3, palette.paperLine);
  fillRoundRect(context, 9, 34, 26, 2.6, 1.3, palette.paperLine);
  fillRoundRect(context, 9, 41, 15, 2.6, 1.3, palette.paperLine);
}

function drawImageContent(context: Context, palette: StagePalette): void {
  context.save();
  context.beginPath();
  context.roundRect(8, 20, 28, 26, 2.5);
  context.clip();
  context.fillStyle = palette.paperTint;
  context.fillRect(8, 20, 28, 26);
  fillRoundRect(context, 13, 24, 6, 6, 3, palette.accent);
  context.fillStyle = palette.print;
  fillPolygon(context, [
    [8, 46],
    [8, 42],
    [16, 34],
    [21, 39],
    [28, 30],
    [36, 39],
    [36, 46],
  ]);
  context.restore();
}

function drawVideoContent(context: Context, palette: StagePalette): void {
  fillRoundRect(context, 8, 21, 28, 23, 3, palette.print);
  context.fillStyle = palette.paper;
  fillPolygon(context, [
    [18.5, 27],
    [27.5, 32.5],
    [18.5, 38],
  ]);
}

/** 압축 파일의 지퍼를 그리는 함수. */
function drawArchiveContent(context: Context, palette: StagePalette): void {
  for (let row = 0; row < 5; row++)
    fillRoundRect(
      context,
      row % 2 ? 22.4 : 17.6,
      8 + row * 4.4,
      4,
      2.6,
      0.6,
      palette.print,
    );
  fillRoundRect(context, 16.5, 31, 11, 15, 3, palette.print);
  fillRoundRect(context, 20, 38.5, 4, 4.5, 1.4, palette.paper);
}

const FILE_CONTENT_DRAWERS: Record<
  StageFileKind,
  (context: Context, palette: StagePalette) => void
> = {
  document: drawDocumentContent,
  image: drawImageContent,
  video: drawVideoContent,
  archive: drawArchiveContent,
};

/**
 * 모서리가 접힌 종이에 파일 종류별 내용을 그리는 함수.
 * 모양은 폭 44, 높이 56.3 크기를 기준으로 정의한다.
 */
export function drawFileIcon(
  context: Context,
  palette: StagePalette,
  kind: StageFileKind,
  x: number,
  y: number,
  width: number,
): void {
  const scale = width / 44;
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  drawPaper(context, palette);
  FILE_CONTENT_DRAWERS[kind](context, palette);
  context.restore();
}
