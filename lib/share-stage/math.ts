/** 값을 최솟값과 최댓값 사이로 제한하는 함수. */
export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

/** 두 값 사이를 비율에 따라 보간하는 함수. */
export function mix(from: number, to: number, ratio: number): number {
  return from + (to - from) * ratio;
}

/** 시작과 끝의 속도와 가속도가 0인 0~1 진행률을 반환하는 함수. */
export function ease(progress: number): number {
  const x = clamp(progress);
  return x * x * x * (10 - 15 * x + 6 * x * x);
}
