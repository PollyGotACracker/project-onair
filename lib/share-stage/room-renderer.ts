import {
  WALL_BASE,
  WALL_HEIGHT,
  WALL_UNITS,
  getSidePanels,
  type Rect,
  type StageGeometry,
} from "@/lib/share-stage/geometry";

const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1.;
  gl_Position = vec4(p, 0, 1);
}`;

/** 이어 붙일 수 있는 표면 텍스처의 한 변 길이(픽셀). */
const SURFACE_SIZE = 1024;

// 석재 표면 요철의 세로 방향 기울기를 녹색 채널에 저장한다.
const SURFACE_SHADER = `#version 300 es
precision highp float;
out vec4 outColor;

vec2 hash(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453) * 2. - 1.;
}

float noise(vec2 p, float period) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define G(o) dot(hash(mod(i + o, period)), f - o)
  return mix(mix(G(vec2(0)), G(vec2(1, 0)), u.x), mix(G(vec2(0, 1)), G(vec2(1)), u.x), u.y);
}

float fbm(vec2 p, float period, int octaves) {
  float sum = 0., amplitude = .5;
  for (int i = 0; i < octaves; i++) {
    sum += amplitude * noise(p * period, period);
    period *= 2.;
    amplitude *= .55;
  }
  return sum;
}

// 작은 기공
float getPores(vec2 p, float period) {
  vec2 q = p * period, i = floor(q);
  float pores = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 o = vec2(x, y), h = hash(mod(i + o, period));
    float r = .05 + .16 * fract(h.x * 7.3 + h.y);
    pores = max(pores, smoothstep(r, r * .35, length(i + o + .5 + h * .4 - q)) * step(.35, h.x));
  }
  return pores;
}

float getHeight(vec2 p) {
  vec2 warp = vec2(fbm(p, 4., 4), fbm(p + .37, 4., 4)) * .10;
  float broad = fbm(p + warp, 6., 7), fine = fbm(p, 64., 4);
  return broad * .9 + fine * .30 - getPores(p, 48.) * .10 - getPores(p + .5, 90.) * .05;
}

void main() {
  vec2 p = gl_FragCoord.xy / ${SURFACE_SIZE}.;
  float e = 1. / ${SURFACE_SIZE}., h = getHeight(p);
  float slope = (getHeight(p + vec2(0, e)) - h) / e;
  outColor = vec4(0, .5 + slope * .016, 0, 1);
}`;

// 벽은 원통의 안쪽 면이며, 벽면 좌표는 (호 길이, 높이)이다.
const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform vec2 uCenter, uWallSize;
uniform vec4 uScreen;
// 파일 목록과 채팅 화면의 중심과 절반 크기
uniform vec4 uFilePanel, uChatPanel;
uniform vec3 uWallColor;
uniform float uFocal, uEyeHeight, uDistance, uRadius, uCameraX, uPixel, uDark;
uniform sampler2D uWall, uSurface;
out vec4 outColor;

const float BASE = ${WALL_BASE};
const float TOP = .035;
const float STEP_DEPTH = .62;
const float STEP_HEIGHT = .05;
const vec3 LAMP_COLOR = vec3(1., .94, .85);

vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }

vec2 wallUv(vec2 q) { return vec2(q.x / uWallSize.x + .5, q.y / uWallSize.y); }

vec3 sampleWall(vec2 q, float lod) {
  vec4 painted = textureLod(uWall, clamp(wallUv(q), .004, .996), lod);
  return toLinear(painted.rgb + uWallColor * (1. - painted.a));
}

// 바닥에 비치는 빛과 반사에 사용하는 흐린 벽면 색
vec3 sampleBlurred(vec2 q, float r) {
  float lod = max(log2(r * float(textureSize(uWall, 0).y) / uWallSize.y) - .6, 0.);
  vec3 c = sampleWall(q, lod) * .28;
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.0472 + .3;
    c += sampleWall(q + vec2(cos(a), sin(a)) * r * .75, lod) * .12;
  }
  return c;
}

bool hitWall(vec3 origin, vec3 ray, out vec2 q) {
  vec2 center = vec2(0, uRadius - uDistance), p = origin.xz - center, d = ray.xz;
  float a = dot(d, d), b = dot(p, d), h = b * b - a * (dot(p, p) - uRadius * uRadius);
  if (h < 0.) return false;
  vec3 w = origin + ray * (-b + sqrt(h)) / a;
  vec2 e = w.xz - center;
  q = vec2(atan(e.x, -e.y) * uRadius, w.y);
  return w.z < 0.;
}

float random(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// 폭이 일정한 선이 픽셀을 덮는 비율
float getLineCoverage(float distance, float halfWidth, float footprint) {
  float covered = clamp((halfWidth + footprint * .5 - distance) / footprint, 0., 1.);
  return covered * min(1., halfWidth * 2. / footprint + .15);
}

// 모서리가 둥근 사각형 윤곽까지의 거리
float getBoxDistance(vec2 p, vec2 halfSize, float radius) {
  vec2 d = abs(p) - halfSize + radius;
  return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - radius;
}

vec4 readSurface(vec2 p, vec2 footprint) {
  return textureGrad(uSurface, p, vec2(footprint.x, 0), vec2(0, footprint.y)) * 2. - 1.;
}

// 이웃한 정수 좌표에서도 방향성이 생기지 않는 난수
float randomPixel(vec2 p) {
  vec3 v = fract(p.xyx * .1031);
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}

// 화면의 픽셀 크기에 맞춘 고운 입자. 거리와 관계없이 크기가 일정하다.
float getGrain() {
  vec2 p = floor(gl_FragCoord.xy), q = floor(gl_FragCoord.xy * .5) + 500.;
  return (randomPixel(p) + randomPixel(p + 211.) - 1.) * .65
    + (randomPixel(q) + randomPixel(q + 211.) - 1.) * .5;
}

// 벽 위쪽 틈에서 내려오는 간접조명의 세기
vec3 getCoveLight(float h) {
  return mix(1.9, .10, uDark) * vec3(1., .975, .95) * (.80 * exp(-(1. - h) * 8.) + .40 * exp(-(1. - h) * 2.4)
    + .12 * exp(-h * 3.));
}

vec3 getWallAlbedo() { return mix(vec3(.050, .0505, .054), vec3(.0170, .0170, .0190), uDark); }

// 벽 아래 틈에 숨긴 간접조명의 색
vec3 getStripLight() { return vec3(1., .93, .84) * mix(.80, .42, uDark); }

// 평평한 대형 세라믹 판의 고운 입자, 판마다 다른 농도와 판 사이의 가는 이음선
float getSlab(vec2 p, float footprint) {
  float pitch = uWallSize.x < 4. ? .44 : 1.1, column = p.x / pitch;
  float seam = (.5 - abs(fract(column) - .5)) * pitch;
  float grain = readSurface(p * .9, vec2(footprint * .9)).y;
  float tone = .96 + .08 * random(vec2(floor(column), 7.));
  return tone * (1. + .07 * grain + .10 * getGrain()) * (1. - .75 * getLineCoverage(seam, .0024, footprint));
}

// 화면 앞면에서 벽까지의 깊이
const float DEPTH = .17;

float getPanelDistance(vec2 q) {
  if (uFilePanel.w < .04) return 1e3;
  return min(getBoxDistance(q - uFilePanel.xy, uFilePanel.zw, .022),
    getBoxDistance(q - uChatPanel.xy, uChatPanel.zw, .022));
}

float getScreenDistance(vec2 q) { return getBoxDistance(q - uScreen.xy, uScreen.zw, .036); }

float getDeviceDistance(vec2 q) { return min(getPanelDistance(q), getScreenDistance(q)); }

// 화면과 밑단의 옆면. 뒤로 갈수록 그늘진다.
vec3 shadeSide(vec2 q, float t) {
  float back = t / DEPTH;
  float isScreen = step(getScreenDistance(q), .01);
  vec3 c = mix(vec3(.030, .029, .031), vec3(.12, .115, .11), isScreen);
  return c * mix(1., .16, sqrt(back)) * mix(1., .55, uDark);
}

// 광선이 화면의 옆면에 닿는 지점의 색
vec3 traceSide(vec2 q, vec2 slant) {
  float t = 0., slide = max(length(slant), 1e-3);
  for (int i = 0; i < 10; i++) {
    float solid = getDeviceDistance(q + slant * t);
    if (solid < .0012 && i > 0) break;
    t = min(t + max(solid, .0015) / slide, DEPTH);
  }
  return shadeSide(q + slant * t, t);
}

// 패널 뒤에서 벽으로 번지는 빛. 스크린 옆은 밝히지 않으며, 다크 테마에서는 꺼진다.
vec3 getLampLight(vec2 q) {
  float away = max(getPanelDistance(q), 0.);
  return LAMP_COLOR * (1. - uDark) * 3.4 * exp(-away * 9.) * smoothstep(.03, .22, getScreenDistance(q));
}

// 화면 뒤쪽. 광선이 벽에 닿는 지점이 화면 안쪽이면 그 화면의 옆면이 보인다.
vec3 shadeBehind(vec2 q, vec2 slant, float footprint) {
  float height = uWallSize.y;
  vec2 p = q + slant * DEPTH;
  float isWall = smoothstep(-footprint * .7, footprint * .7, getDeviceDistance(p));
  vec3 side = isWall < 1. ? traceSide(q, slant) : vec3(0);
  if (isWall <= 0.) return side;

  float h = clamp(p.y / height, 0., 1.);
  vec2 d = p - uScreen.xy, outside = max(abs(d) - uScreen.zw, 0.);
  float gap = length(outside);

  vec3 light = getCoveLight(h) + vec3(.20, .195, .19);
  light += vec3(1., .98, .95) * (.95 * exp(-gap * 3.2) + .24 * exp(-gap * .9)) * .75;
  float slab = getSlab(p, footprint);
  vec3 c = getWallAlbedo() * light * slab;

  float shadow = exp(-max(getDeviceDistance(p + vec2(0, .085)), 0.) * 13.);
  float contact = exp(-max(getDeviceDistance(p), 0.) * 34.);
  c *= (1. - .62 * shadow) * (1. - .40 * contact);
  c += getWallAlbedo() * getLampLight(p) * slab;
  return mix(side, c, isWall);
}

// 목록과 채팅이 표시되는 무광 화면의 앞면
vec3 shadePanel(vec2 q, float footprint) {
  float depth = -getPanelDistance(q), gap = length(max(abs(q - uScreen.xy) - uScreen.zw, 0.));
  float v = clamp((q.y - uFilePanel.y) / uFilePanel.w, -1., 1.);
  vec3 c = toLinear(uWallColor) * mix(.80, 1.30, .5 + .5 * v) + vec3(.014, .0135, .014) * exp(-gap * 2.6);
  // 깎인 모서리는 위쪽에서만 빛을 받는다.
  float edge = 1. - smoothstep(0., .005 + footprint * .5, depth);
  return c + vec3(.085, .081, .076) * edge * (.12 + .88 * smoothstep(-.2, 1., v)) * mix(1., .5, uDark);
}

// 디자인월과, 그 앞에 띄워 단 파일 목록과 채팅의 화면
vec3 shadeDesignWall(vec2 q, vec2 slant, float footprint) {
  float isWall = smoothstep(-footprint * .6, footprint * .6, getPanelDistance(q));
  vec3 c = vec3(0);
  if (isWall < 1.) c = shadePanel(q, footprint);
  if (isWall > 0.) c = mix(c, shadeBehind(q, slant, footprint), isWall);
  return c;
}

// 벽에 붙은 파일과 채팅의 불투명도
float getAlpha(vec2 q, float lod) { return textureLod(uWall, wallUv(q), lod).a; }

// 파일과 채팅, 그 아래에 얕게 지는 그림자
vec3 paintItems(vec3 wall, vec4 painted, vec2 q) {
  float shadow = getAlpha(q + vec2(0., .006), 2.4);
  return toLinear(painted.rgb + pow(wall * (1. - .3 * shadow), vec3(.4545)) * (1. - painted.a));
}

// 스크린 앞면. 둥글게 깎은 모서리만 빛과 그늘을 받고 안쪽 색은 그대로 유지한다.
vec3 shadeScreen(vec3 c, vec2 q) {
  vec2 inner = uScreen.zw - abs(q - uScreen.xy);
  float edge = min(inner.x, inner.y);
  float bevel = 1. - smoothstep(0., .013, edge);
  float up = inner.y < inner.x ? sign(q.y - uScreen.y) : .15;
  return min(c * (c.r >= c.b ? 1.10 : 1.), 1.) * (1. + bevel * bevel * (up > 0. ? .10 : -.30));
}

vec3 shadeWall(vec2 q, vec3 ray, vec3 upperWall, float edge) {
  float height = uWallSize.y;
  vec2 p = vec2(q.x, q.y - BASE);
  vec4 painted = texture(uWall, wallUv(p));
  // 스크린의 가장자리는 안쪽 색을 그대로 늘려 쓰고, 윤곽은 픽셀을 덮는 비율로 부드럽게 섞는다.
  vec2 limit = uScreen.zw - .004;
  vec4 content = texture(uWall, wallUv(uScreen.xy + clamp(p - uScreen.xy, -limit, limit)));
  float onScreen = clamp(.5 - getScreenDistance(p) / edge, 0., 1.);
  float angle = q.x / uRadius;
  vec2 outward = vec2(sin(angle), -cos(angle)), along = vec2(cos(angle), sin(angle));
  vec2 slant = vec2(dot(ray.xz, along), ray.y) / max(dot(ray.xz, outward), .1);
  vec3 wall = shadeDesignWall(p, slant, edge);
  vec3 screen = wall;
  // 펼쳐지는 중인 화면 바깥의 파일과 채팅은 표시하지 않는다.
  if (onScreen < 1.) screen = mix(paintItems(wall, painted, p), wall, smoothstep(-edge, 0., getPanelDistance(p)));
  if (onScreen > 0.) screen = mix(screen, shadeScreen(toLinear(content.rgb), p), onScreen);

  // 아래 틈은 벽 뒤에 숨긴 조명이 비추고, 윗단은 둥근 단면으로 빛을 받는다.
  float base = clamp(q.y / BASE, 0., 1.), cap = clamp((q.y - height - BASE) / TOP, 0., 1.);
  vec3 slot = getStripLight() * mix(.42, 1., base * base) * step(q.y, height * .5);
  vec3 frame = slot + vec3(.022, .020, .024) * step(height * .5, q.y)
    + mix(vec3(.26, .25, .24), vec3(.06), uDark) * smoothstep(.35, 1., cap) * step(BASE, q.y);
  vec3 upper = upperWall * (1. - .34 * exp(-(q.y - height - BASE - TOP) * 9.))
    * mix(1., .9, smoothstep(0., 2., q.y - height));
  float inside = smoothstep(BASE - edge * .5, BASE + edge * .5, q.y)
    * smoothstep(height + BASE + edge * .5, height + BASE - edge * .5, q.y);
  float above = smoothstep(height + BASE + TOP - edge * .5, height + BASE + TOP + edge * .5, q.y);
  return mix(mix(frame, screen, inside), upper, above);
}

// 타일의 폭(각도)과 길이. 좁은 화면에서도 여러 장이 보이도록 작게 나눈다.
vec2 getTileSize() { return vec2(.135, .78) * (uWallSize.x < 4. ? .5 : 1.); }

// 벽을 따라 부채꼴로 나눈 석재 타일
vec3 shadeTile(vec3 color, vec2 k, vec3 f, vec3 ray, vec3 origin) {
  float pixel = length(f - origin) * uPixel / uDistance;
  float across = atan(k.x, -k.y) / getTileSize().x + .5, along = (uRadius - STEP_DEPTH - length(k)) / getTileSize().y;
  vec2 cell = floor(vec2(across, along)), u = fract(vec2(across, along));
  vec2 edge = min(u, 1. - u) * getTileSize() * vec2(length(k), 1.);
  float joint = max(getLineCoverage(edge.x, .0022, pixel),
    getLineCoverage(edge.y, .0022, pixel / max(-ray.y, .05)));
  // 줄눈 바로 옆의 깎인 모서리는 화면 쪽에서 오는 빛을 받는다.
  float bevel = getLineCoverage(abs((1. - u.y) * getTileSize().y - .007), .0025, pixel / max(-ray.y, .05));
  float tone = .93 + .14 * random(cell + 3.);
  // 가운데 문구와 버튼 주변은 줄눈을 옅게 표시한다.
  float quiet = mix(uWallSize.x < 4. ? .55 : .30, 1., smoothstep(.75, 1.5, abs(f.x)));
  return color * mix(1., tone, quiet) * (1. - .55 * joint * quiet) * (1. + .22 * bevel * quiet);
}

vec3 shadeGround(vec3 f, float rise, vec3 origin, vec3 ray, vec3 floorColor) {
  float height = uWallSize.y;
  vec2 k = f.xz - vec2(0, uRadius - uDistance);
  float gap = max(uRadius - length(k), 0.), x = atan(k.x, -k.y) * uRadius;
  vec3 c = floorColor * mix(1., .62, smoothstep(1.2, 3.6, gap) * smoothstep(.6, 2.6, abs(f.x)));
  if (rise > .5) c *= 1.10 - .10 * smoothstep(.0, STEP_DEPTH, gap);
  else c = shadeTile(c, k, f, ray, origin) * (1. - .45 * exp(-max(gap - STEP_DEPTH, 0.) * 14.));
  c *= 1. - .16 * exp(-gap * 2.2);
  c += floorColor * getStripLight() * (1.5 * exp(-gap * 9.) + .45 * exp(-gap * 2.6)) * mix(1., 3., uDark);

  c += floorColor * vec3(.34, .32, .29) * mix(.9, 1.6, uDark) * exp(-gap * 1.5);

  vec3 glow = vec3(0);
  float glowLod = log2(.45 * float(textureSize(uWall, 0).y) / height) + .1;
  for (int i = -2; i <= 2; i++) {
    float o = float(i);
    glow += sampleWall(vec2(x + o * (.35 + gap * .5), height * .45), glowLod) * exp(-o * o * .35);
  }
  c += glow / 3.05 * floorColor * mix(1.7, .7, uDark) * gap / (.10 + gap * gap * 1.5 + gap * .35);

  vec2 m;
  vec2 cell = floor(vec2(atan(k.x, -k.y) / getTileSize().x + .5, (uRadius - STEP_DEPTH - length(k)) / getTileSize().y));
  vec2 tilt = rise > .5 ? vec2(0) : (vec2(random(cell), random(cell + 5.)) - .5) * .010;
  if (hitWall(f, reflect(ray, normalize(vec3(tilt.x, 1., tilt.y))), m) && m.y < height + BASE) {
    float h = m.y - BASE;
    vec3 reflection = h > 0. ? sampleBlurred(vec2(m.x, h), .16 + .5 * h) : vec3(.02);
    if (h > 0.) {
      // 화면이 없는 자리에는 디자인월의 밝기가 비친다.
      float soft = .10 + .5 * h;
      float isWall = smoothstep(-soft, soft, getDeviceDistance(vec2(m.x, h)));
      reflection += getWallAlbedo() * (getCoveLight(h / height) + .2) * isWall * .7;
    }
    reflection *= smoothstep(-.05, .34, h);
    float fresnel = mix(.24, .05, uDark) + .62 * pow(1. - max(-ray.y, 0.), 4.5);
    // 문구와 버튼이 있는 앞쪽 바닥은 반사하지 않는다.
    fresnel *= 1.25 * (1. - smoothstep(STEP_DEPTH * .9, STEP_DEPTH + .75, gap));
    float amount = clamp(fresnel * mix(1.15, .65, uDark) * exp(-max(h, 0.) * .85), 0., 1.);
    c = mix(c, reflection, amount * smoothstep(height, height * .55, h));
  }
  return c * (1. + mix(.15, .22, uDark) * getGrain());
}

// 단의 옆면. 아래는 바닥과 닿는 그늘, 위는 둥글게 깎은 모서리의 빛을 표현한다.
float shadeNosing(float h) {
  return mix(.22, .50, h) + .55 * smoothstep(.80, .97, h);
}

// 벽 앞의 낮은 단과 그 앞의 바닥
vec3 shadeFloor(vec3 origin, vec3 ray, vec3 floorColor) {
  float down = min(ray.y, -1e-4);
  vec3 ground = origin - ray * uEyeHeight / down;

  vec3 top = origin + ray * (STEP_HEIGHT - uEyeHeight) / down;
  vec2 center = vec2(0, uRadius - uDistance), p = origin.xz - center;
  float inner = uRadius - STEP_DEPTH, pixel = length(top - origin) * uPixel / uDistance;
  float onTop = clamp((length(top.xz - center) - inner) / (pixel / max(-ray.y, .05)) + .5, 0., 1.);
  float a = dot(ray.xz, ray.xz), b = dot(p, ray.xz);
  float t = (-b + sqrt(max(b * b - a * (dot(p, p) - inner * inner), 0.))) / a;
  float y = origin.y + ray.y * t, onRiser = clamp(y / pixel + .5, 0., 1.);
  // shadeGround는 호출할 때마다 인라인되어 컴파일 시간이 늘어나므로 한 번만 호출한다.
  bool isTop = onTop > 0.;
  vec3 c = shadeGround(isTop ? top : ground, isTop ? 1. : 0., origin, ray, floorColor);
  vec3 nosing = floorColor * shadeNosing(clamp(y / STEP_HEIGHT, 0., 1.));
  return mix(c, nosing, isTop ? 1. - onTop : onRiser);
}

void main() {
  vec2 u = (gl_FragCoord.xy - uCenter) / uFocal;
  vec3 origin = vec3(uCameraX, uEyeHeight, 0);
  vec3 ray = normalize(vec3(u.x - uCameraX / uDistance, u.y, -1.));
  vec3 upperWall = mix(vec3(.62, .585, .555), vec3(.007, .0065, .0075), uDark);
  vec3 floorColor = mix(vec3(.33, .306, .288), vec3(.013, .012, .0135), uDark);
  float edge = uPixel * 1.2;
  vec2 q = vec2(0);
  bool isWall = hitWall(origin, ray, q);

  bool isFloor = q.y < edge * .5 || !isWall;
  vec3 c = isFloor && q.y < -edge ? vec3(0) : shadeWall(q, ray, upperWall, edge);
  if (isFloor) {
    vec3 ground = shadeFloor(origin, ray, floorColor);
    c = isWall ? mix(ground, c, smoothstep(-edge * .5, edge * .5, q.y)) : ground;
  }

  vec2 vignette = u * vec2(.55, .8);
  c = pow(max(c * (1. - .10 * dot(vignette, vignette)), 0.), vec3(.4545));
  // 어두운 영역의 색 띠를 줄이는 디더링
  c += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 220.;
  outColor = vec4(c, 1);
}`;

/** 벽면과 바닥을 그리는 WebGL 렌더러 타입. */
export interface RoomRenderer {
  /** 벽면 캔버스의 내용을 텍스처로 전송한다. */
  uploadWall(wall: HTMLCanvasElement): void;
  /** 카메라 위치와 테마에 맞춰 한 프레임을 그린다. */
  draw(
    geometry: StageGeometry,
    screen: Rect,
    cameraX: number,
    darkness: number,
  ): void;
  dispose(): void;
}

/**
 * 셰이더 두 개의 연결을 시작한 WebGL 프로그램을 반환하는 함수. 결과는 `assertLinked`로 확인한다.
 * @throws 셰이더를 생성할 수 없는 경우.
 */
function createProgram(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
): WebGLProgram {
  const program = gl.createProgram();
  const sources: [number, string][] = [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ];
  for (const [type, source] of sources) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("셰이더를 생성하지 못했습니다.");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

/**
 * 프로그램의 연결이 끝날 때까지 기다리고 결과를 확인하는 함수.
 * @throws 셰이더를 연결할 수 없는 경우.
 */
function assertLinked(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
): void {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(
      `셰이더를 연결하지 못했습니다: ${gl.getProgramInfoLog(program)}`,
    );
  }
}

/** 석재의 요철 기울기를 저장한 텍스처를 생성하는 함수. */
function createSurfaceTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const program = createProgram(gl, VERTEX_SHADER, SURFACE_SHADER);
  assertLinked(gl, program);
  const texture = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(
    gl.TEXTURE_2D,
    Math.log2(SURFACE_SIZE) + 1,
    gl.RGBA8,
    SURFACE_SIZE,
    SURFACE_SIZE,
  );
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0,
  );
  gl.viewport(0, 0, SURFACE_SIZE, SURFACE_SIZE);
  gl.useProgram(program);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.generateMipmap(gl.TEXTURE_2D);
  const anisotropic = gl.getExtension("EXT_texture_filter_anisotropic");
  if (anisotropic)
    gl.texParameterf(
      gl.TEXTURE_2D,
      anisotropic.TEXTURE_MAX_ANISOTROPY_EXT,
      8,
    );
  gl.deleteFramebuffer(framebuffer);
  gl.deleteProgram(program);
  return texture;
}

/**
 * 벽면과 바닥을 그리는 WebGL 렌더러를 생성하는 함수.
 * @param wallColor `#rrggbb` 형식의 벽 색상.
 * @throws 셰이더를 생성하거나 연결할 수 없는 경우.
 */
export function createRoomRenderer(
  gl: WebGL2RenderingContext,
  wallColor: string,
): RoomRenderer {
  const program = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
  const locations = new Map<string, WebGLUniformLocation | null>();
  let texture: WebGLTexture | null = null;
  let textureSize = "";
  gl.activeTexture(gl.TEXTURE1);
  // 두 프로그램의 연결이 동시에 진행되도록 표면 텍스처를 생성한 뒤에 확인한다.
  const surface = createSurfaceTexture(gl);
  assertLinked(gl, program);
  gl.activeTexture(gl.TEXTURE0);
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, "uSurface"), 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const wallRgb = Number.parseInt(wallColor.trim().slice(1), 16);
  gl.uniform3f(
    gl.getUniformLocation(program, "uWallColor"),
    ((wallRgb >> 16) & 255) / 255,
    ((wallRgb >> 8) & 255) / 255,
    (wallRgb & 255) / 255,
  );

  function getLocation(name: string) {
    if (!locations.has(name))
      locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  }

  function createWallTexture(width: number, height: number) {
    gl.deleteTexture(texture);
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const levels = Math.floor(Math.log2(Math.max(width, height))) + 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, width, height);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const anisotropic = gl.getExtension("EXT_texture_filter_anisotropic");
    if (anisotropic)
      gl.texParameterf(
        gl.TEXTURE_2D,
        anisotropic.TEXTURE_MAX_ANISOTROPY_EXT,
        8,
      );
  }

  return {
    uploadWall(wall) {
      const size = `${wall.width}x${wall.height}`;
      if (size !== textureSize) {
        createWallTexture(wall.width, wall.height);
        textureSize = size;
      }
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        wall,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
    },

    draw(geometry, screen, cameraX, darkness) {
      const { width, height, pixelRatio, floor } = geometry;
      const { eyeHeight, distance, radius, pixelsPerUnit } = geometry;
      const { drawingBufferWidth, drawingBufferHeight } = gl;
      const horizon = floor - eyeHeight * pixelsPerUnit;
      gl.useProgram(program);
      gl.viewport(0, 0, drawingBufferWidth, drawingBufferHeight);
      gl.uniform2f(
        getLocation("uCenter"),
        (width / 2) * pixelRatio,
        (height - horizon) * pixelRatio,
      );
      gl.uniform2f(
        getLocation("uWallSize"),
        geometry.wallWidth / WALL_UNITS,
        WALL_HEIGHT / WALL_UNITS,
      );
      gl.uniform4f(
        getLocation("uScreen"),
        (screen.x + screen.width / 2 - geometry.wallWidth / 2) / WALL_UNITS,
        (WALL_HEIGHT - (geometry.marginTop + screen.y + screen.height) / 2) /
          WALL_UNITS,
        screen.width / 2 / WALL_UNITS,
        (screen.y + screen.height - geometry.marginTop) / 2 / WALL_UNITS,
      );
      gl.uniform1f(
        getLocation("uFocal"),
        pixelsPerUnit * distance * pixelRatio,
      );
      // 창 표시줄이 사라지는 생성과 입장 단계에서는 목록과 채팅 화면도 접힌다.
      const windowRatio =
        (screen.y - geometry.marginTop) / geometry.titleBarHeight;
      const [files, chat] = getSidePanels(geometry, screen);
      for (const [name, panel] of [
        ["uFilePanel", files],
        ["uChatPanel", chat],
      ] as const)
        gl.uniform4f(
          getLocation(name),
          (panel.x + panel.width / 2 - geometry.wallWidth / 2) / WALL_UNITS,
          (WALL_HEIGHT - panel.y - panel.height / 2) / WALL_UNITS,
          panel.width / 2 / WALL_UNITS,
          (panel.height / 2 / WALL_UNITS) * windowRatio,
        );
      gl.uniform1f(getLocation("uEyeHeight"), eyeHeight);
      gl.uniform1f(getLocation("uDistance"), distance);
      gl.uniform1f(getLocation("uRadius"), radius);
      gl.uniform1f(getLocation("uCameraX"), cameraX);
      gl.uniform1f(getLocation("uPixel"), 1 / (pixelsPerUnit * pixelRatio));
      gl.uniform1f(getLocation("uDark"), darkness);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    dispose() {
      gl.deleteTexture(texture);
      gl.deleteTexture(surface);
      gl.deleteProgram(program);
    },
  };
}
