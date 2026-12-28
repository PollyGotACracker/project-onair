import {
  WALL_BASE,
  WALL_HEIGHT,
  WALL_UNITS,
  type StageGeometry,
} from "@/lib/share-stage/geometry";

const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1.;
  gl_Position = vec4(p, 0, 1);
}`;

// 벽은 원통의 안쪽 면이며, 벽면 좌표는 (호 길이, 높이)이다.
const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform vec2 uCenter, uWallSize;
uniform float uFocal, uEyeHeight, uDistance, uRadius, uCameraX, uPixel, uDark;
uniform sampler2D uWall;
out vec4 outColor;

const float BASE = ${WALL_BASE};
const float TOP = .035;

vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }

vec2 wallUv(vec2 q) { return vec2(q.x / uWallSize.x + .5, q.y / uWallSize.y); }

vec3 sampleWall(vec2 q, float lod) {
  return toLinear(textureLod(uWall, clamp(wallUv(q), .004, .996), lod).rgb);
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

vec3 shadeWall(vec2 q, vec3 upperWall, float edge) {
  float height = uWallSize.y;
  vec3 screen = toLinear(texture(uWall, wallUv(vec2(q.x, q.y - BASE))).rgb);
  vec3 frame = vec3(.022, .020, .024)
    + vec3(.05) * smoothstep(height + BASE + TOP - .012, height + BASE + TOP, q.y);
  vec3 upper = upperWall * (1. - .16 * exp(-(q.y - height - BASE) * 5.))
    * mix(1., .9, smoothstep(0., 2., q.y - height));
  float inside = smoothstep(BASE - edge * .5, BASE + edge * .5, q.y)
    * smoothstep(height + BASE + edge * .5, height + BASE - edge * .5, q.y);
  float above = smoothstep(height + BASE + TOP - edge * .5, height + BASE + TOP + edge * .5, q.y);
  return mix(mix(frame, screen, inside), upper, above);
}

vec3 shadeFloor(vec3 origin, vec3 ray, vec3 floorColor) {
  float height = uWallSize.y;
  vec3 f = origin + ray * (-uEyeHeight / min(ray.y, -1e-4));
  vec2 k = f.xz - vec2(0, uRadius - uDistance);
  float gap = max(uRadius - length(k), 0.), x = atan(k.x, -k.y) * uRadius;
  vec3 c = floorColor * mix(1., .80, smoothstep(1.2, 3.6, gap));
  c *= 1. - .62 * exp(-gap * 11.) - .16 * exp(-gap * 2.2);

  vec3 glow = vec3(0);
  for (int i = -2; i <= 2; i++) {
    float o = float(i);
    glow += sampleBlurred(vec2(x + o * (.35 + gap * .5), height * .45), .45) * exp(-o * o * .35);
  }
  c += glow / 3.05 * floorColor * mix(1.7, .7, uDark) * gap / (.10 + gap * gap * 1.5 + gap * .35);

  vec2 m;
  if (hitWall(f, reflect(ray, vec3(0, 1, 0)), m) && m.y < height + BASE) {
    float h = m.y - BASE;
    vec3 reflection = h > 0. ? sampleBlurred(vec2(m.x, h), .075 + .24 * h) : vec3(.02);
    reflection *= smoothstep(-.05, .34, h);
    float fresnel = mix(.24, .05, uDark) + .62 * pow(1. - max(-ray.y, 0.), 4.5);
    float amount = clamp(fresnel * mix(1.15, .65, uDark) * exp(-max(h, 0.) * .85), 0., 1.);
    c = mix(c, reflection, amount * smoothstep(height, height * .55, h));
  }
  return c;
}

void main() {
  vec2 u = (gl_FragCoord.xy - uCenter) / uFocal;
  vec3 origin = vec3(uCameraX, uEyeHeight, 0);
  vec3 ray = normalize(vec3(u.x - uCameraX / uDistance, u.y, -1.));
  vec3 upperWall = mix(vec3(.62, .585, .555), vec3(.040, .036, .043), uDark);
  vec3 floorColor = mix(vec3(.43, .392, .365), vec3(.026, .023, .027), uDark);
  float edge = uPixel * 1.2;
  vec2 q = vec2(0);
  bool isWall = hitWall(origin, ray, q);

  vec3 c = shadeWall(q, upperWall, edge);
  if (q.y < edge * .5 || !isWall) {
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
  draw(geometry: StageGeometry, cameraX: number, darkness: number): void;
  dispose(): void;
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram();
  const sources: [number, string][] = [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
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
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(
      `셰이더를 연결하지 못했습니다: ${gl.getProgramInfoLog(program)}`,
    );
  }
  return program;
}

/**
 * 벽면과 바닥을 그리는 WebGL 렌더러를 생성하는 함수.
 * @throws 셰이더를 생성하거나 연결할 수 없는 경우.
 */
export function createRoomRenderer(gl: WebGL2RenderingContext): RoomRenderer {
  const program = createProgram(gl);
  const locations = new Map<string, WebGLUniformLocation | null>();
  let texture: WebGLTexture | null = null;
  let textureSize = "";
  gl.useProgram(program);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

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

    draw(geometry, cameraX, darkness) {
      const { width, height, pixelRatio, floor } = geometry;
      const { eyeHeight, distance, radius, pixelsPerUnit } = geometry;
      const { drawingBufferWidth, drawingBufferHeight } = gl;
      const horizon = floor - eyeHeight * pixelsPerUnit;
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
      gl.uniform1f(
        getLocation("uFocal"),
        pixelsPerUnit * distance * pixelRatio,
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
      gl.deleteProgram(program);
    },
  };
}
