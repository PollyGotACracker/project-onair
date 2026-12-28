import { clamp, mix } from "@/lib/share-stage/math";

/** 벽면의 논리 높이. 벽면의 모든 좌표는 이 높이를 기준으로 계산한다. */
export const WALL_HEIGHT = 720;

/** 논리 좌표를 3D 공간의 길이로 바꾸는 비율. */
export const WALL_UNITS = 360;

/** 스크린 아래 모서리와 바닥 사이의 높이(3D 공간 길이). */
export const WALL_BASE = 0.055;

const COMPACT_MAX_WIDTH = 900;
const TABLET_MIN_WIDTH = 600;
const MAX_PIXEL_RATIO = 2;

/** 벽면 또는 화면의 좌표 타입. */
export type Point = [x: number, y: number];

/** 벽면에 있는 사각형 영역 타입. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 화면 크기에 따라 결정되는 벽면과 카메라의 배치 타입. */
export interface StageGeometry {
  width: number;
  height: number;
  /** 모바일과 세로 화면에서 사용하는 배치인지 여부. */
  isCompact: boolean;
  pixelRatio: number;
  /** 벽과 바닥이 만나는 화면 y 좌표. */
  floor: number;
  /** 카메라와 벽 사이의 거리. */
  distance: number;
  /** 곡면 벽의 반지름. */
  radius: number;
  /** 바닥부터 카메라까지의 높이. */
  eyeHeight: number;
  /** 3D 공간 길이 1에 해당하는 화면 픽셀 수. */
  pixelsPerUnit: number;
  /** 화면 1px에 해당하는 벽면의 논리 길이. 태블릿은 1.4배이다. */
  unit: number;
  wallWidth: number;
  screenX: number;
  screenWidth: number;
  titleBarHeight: number;
  marginTop: number;
  marginBottom: number;
}

/**
 * 화면 크기에 맞는 벽면과 카메라의 배치를 계산하는 함수.
 * @param floor 벽과 바닥이 만나는 화면 y 좌표.
 */
export function createStageGeometry(
  width: number,
  height: number,
  floor: number,
): StageGeometry {
  const isCompact = width < COMPACT_MAX_WIDTH || width < height;
  const isTablet = isCompact && width > TABLET_MIN_WIDTH;
  const pixelsPerUnit = floor / (isCompact ? 2.02 : 2.15);
  const pixel = WALL_UNITS / pixelsPerUnit;
  const unit = pixel * (isTablet ? 1.4 : 1);
  const screenWidth = isCompact
    ? width * 0.93 * pixel
    : Math.min(1224, (width - 590) * unit);
  const wallWidth = Math.ceil(
    isCompact
      ? width * pixel * 1.12
      : Math.max(1728, screenWidth + 640 * unit),
  );

  return {
    width,
    height,
    isCompact,
    pixelRatio: Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO),
    floor,
    distance: 5,
    radius: isCompact ? 7 : 7.4,
    eyeHeight: 1.1,
    pixelsPerUnit,
    unit,
    wallWidth,
    screenX: (wallWidth - screenWidth) / 2,
    screenWidth,
    titleBarHeight: (isCompact ? 24 : 34) * unit,
    marginTop: isCompact ? 72 * unit : 36,
    marginBottom: isCompact ? 108 * unit : 36,
  };
}

/**
 * 벽면에서 스크린 내용이 표시되는 영역을 계산하는 함수.
 * @param windowRatio 창 표시줄과 채널 활동이 차지하는 비율. 메인은 1, 생성과 입장은 0이다.
 */
export function getScreenRect(
  geometry: StageGeometry,
  windowRatio: number,
): Rect {
  const { isCompact, unit, marginTop, marginBottom } = geometry;
  const y = marginTop + geometry.titleBarHeight * windowRatio;
  const bottom = isCompact
    ? mix(44 * unit, marginBottom, windowRatio)
    : marginBottom;

  return {
    x: geometry.screenX,
    y,
    width: geometry.screenWidth,
    height: WALL_HEIGHT - y - bottom,
  };
}

/**
 * 벽면의 논리 좌표를 화면 픽셀 좌표로 변환하는 함수.
 * @param cameraX 카메라의 좌우 이동 거리.
 */
export function projectToScreen(
  geometry: StageGeometry,
  [x, y]: Point,
  cameraX: number,
): Point {
  const { distance, radius, eyeHeight, pixelsPerUnit } = geometry;
  const angle = (x - geometry.wallWidth / 2) / WALL_UNITS / radius;
  const wallX = Math.sin(angle) * radius;
  const wallY = (WALL_HEIGHT - y) / WALL_UNITS + WALL_BASE;
  const depth = distance - radius + Math.cos(angle) * radius;
  const scale = pixelsPerUnit * distance;

  return [
    geometry.width / 2 +
      ((wallX - cameraX) / depth + cameraX / distance) * scale,
    geometry.floor -
      eyeHeight * pixelsPerUnit -
      ((wallY - eyeHeight) / depth) * scale,
  ];
}

/** 벽면 텍스처의 픽셀 크기를 계산하는 함수. */
export function getWallTextureSize(
  geometry: StageGeometry,
): [width: number, height: number] {
  const { pixelsPerUnit, pixelRatio, wallWidth } = geometry;
  const scale = clamp(
    (pixelsPerUnit / WALL_UNITS) * pixelRatio * 1.35,
    0,
    Math.min(2.2, 4096 / wallWidth),
  );
  const roundToFour = (value: number) => Math.round(value / 4) * 4;
  return [roundToFour(wallWidth * scale), roundToFour(WALL_HEIGHT * scale)];
}
