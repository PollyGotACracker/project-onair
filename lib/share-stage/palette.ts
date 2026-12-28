/** 캔버스에서 사용하는 디자인 토큰 값 타입. */
export interface StagePalette {
  font: string;
  accent: string;
  accentBright: string;
  selection: string;
  wall: string;
  onWall: string;
  onWallMuted: string;
  bubble: string;
  track: string;
  person: string;
  paper: string;
  paperFold: string;
  paperTint: string;
  paperLine: string;
  blueprint: string;
  print: string;
  placeholder: string;
  titleBar: string;
}

/** `globals.css`의 `--stage-*` 토큰 값을 읽어 반환하는 함수. */
export function readStagePalette(): StagePalette {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) =>
    style.getPropertyValue(`--stage-${name}`).trim();

  return {
    font: read("font"),
    accent: read("accent"),
    accentBright: read("accent-bright"),
    selection: read("selection"),
    wall: read("wall"),
    onWall: read("on-wall"),
    onWallMuted: read("on-wall-muted"),
    bubble: read("bubble"),
    track: read("track"),
    person: read("person"),
    paper: read("paper"),
    paperFold: read("paper-fold"),
    paperTint: read("paper-tint"),
    paperLine: read("paper-line"),
    blueprint: read("blueprint"),
    print: read("print"),
    placeholder: read("placeholder"),
    titleBar: read("title-bar"),
  };
}
