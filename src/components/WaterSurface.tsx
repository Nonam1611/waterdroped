import { useEffect, useRef, useState } from "react";
import waterBed from "@/assets/water-bed.jpg";
import { DEFAULT_PARAMS, type WaterParams } from "@/lib/water-params";
import { getCapability } from "@/lib/device-capability";

const MAX_RIPPLES = 32;
const LIFETIME = 5;

const vertexSource = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const fragmentSource = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTexture;
uniform vec2 uResolution;
uniform vec2 uImageSize;
uniform float uTime;
uniform int uRippleCount;
uniform vec4 uRipples[32];
uniform float uStrength, uWind, uFoam;
uniform float uSpeed, uFreq, uDecay, uReflect, uSplash, uRefract;
uniform vec3 uTint;
uniform vec3 uLightColor, uAmbient, uPartColor, uSeasonTint;
uniform vec2 uSunPos;
uniform float uSunSize, uPartAmount, uPartFall, uCaustic, uFrost;
uniform vec4 uVortex[3];
uniform int uVortexCount;
uniform vec4 uFlow[6];
uniform int uFlowCount;
uniform float uGlow, uStream;
float hash2(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }

vec2 cover(vec2 uv) {
  float screenRatio = uResolution.x / uResolution.y;
  float imageRatio = uImageSize.x / uImageSize.y;
  vec2 scale = screenRatio > imageRatio
    ? vec2(1.0, imageRatio / screenRatio)
    : vec2(screenRatio / imageRatio, 1.0);
  return (uv - 0.5) * scale + 0.5;
}

void wave(vec2 src, float age, float strength, vec2 aspect, inout vec2 normal, inout float crests, inout float troughs) {
  vec2 delta = (vUv - src) * aspect;
  float dist = length(delta);
  float radius = 0.012 + age * 0.235 * uSpeed;
  float off = dist - radius;
  float envelopeWidth = 0.033 + age * 0.008;
  if (abs(off) > envelopeWidth * 2.6) return;
  float envelope = exp(-pow(off / envelopeWidth, 2.0) * 0.95);
  if (envelope < 0.002) return;
  float oscillation = off * 130.0 * uFreq;
  float decay = exp(-age * 0.72 * uDecay) * smoothstep(5.0, 3.5, age);
  float force = strength * envelope * decay * uStrength;
  vec2 direction = delta / max(dist, 0.0001);
  normal += direction * cos(oscillation) * force;
  crests += sin(oscillation) * force;
  troughs += abs(cos(oscillation)) * force;
}

float hash(float n) { return fract(sin(n) * 43758.5453); }

void main() {
  vec2 aspect = uResolution / min(uResolution.x, uResolution.y);
  vec2 normal = vec2(0.0);
  float crests = 0.0;
  float troughs = 0.0;
  float sparkle = 0.0;
  float splash = 0.0;
  float shadow = 0.0;

  for (int i = 0; i < 32; i++) {
    if (i >= uRippleCount) break;
    vec4 ripple = uRipples[i];
    float age = uTime - ripple.z;
    if (age < 0.0 || age > 5.0) continue;
    vec2 p = ripple.xy;
    wave(p, age, ripple.w, aspect, normal, crests, troughs);
    // Edge reflections: mirrored sources bounce waves back from each wall.
    float r = ripple.w * uReflect;
    if (r > 0.04) {
      wave(vec2(-p.x, p.y), age, r, aspect, normal, crests, troughs);
      wave(vec2(2.0 - p.x, p.y), age, r, aspect, normal, crests, troughs);
      wave(vec2(p.x, -p.y), age, r, aspect, normal, crests, troughs);
      wave(vec2(p.x, 2.0 - p.y), age, r, aspect, normal, crests, troughs);
    }

    vec2 delta = (vUv - p) * aspect;
    float dist = length(delta);
    sparkle += exp(-dist * 110.0) * exp(-age * 12.0) * ripple.w;

    // Splash: droplets thrown outward on a ballistic arc, then falling back.
    if (age < 0.7 && dist < 0.2) {
      for (int k = 0; k < 14; k++) {
        float fk = float(k);
        float seed = ripple.z * 13.7 + fk * 7.31;
        float ang = fk / 14.0 * 6.2832 + hash(seed) * 0.5;
        float speed = (0.05 + hash(seed + 1.0) * 0.07) * ripple.w;
        float life = 0.45 + hash(seed + 2.0) * 0.25;
        float t = age / life;
        if (t > 1.0) continue;
        float height = 4.0 * t * (1.0 - t);
        vec2 dir = vec2(cos(ang), sin(ang));
        vec2 ground = dir * speed * age;
        vec2 drop = ground + vec2(0.0, height * 0.035 * ripple.w);
        float size = (0.0035 + hash(seed + 3.0) * 0.004) * (1.0 - t * 0.4);
        splash += smoothstep(size, size * 0.3, length(delta - drop));
        shadow += smoothstep(size * 2.2, 0.0, length(delta - ground - vec2(0.004, -0.004))) * height * 0.5;
      }
      // Central crown column right after impact.
      splash += exp(-dist * 160.0) * smoothstep(0.25, 0.0, age) * ripple.w * 1.4;
    }
  }

  float drift = uTime * 0.31;
  vec2 slowMotion = vec2(
    sin(vUv.y * 27.0 + drift) * cos(vUv.x * 18.0 - drift * 0.6),
    cos(vUv.x * 24.0 + drift * 0.8) * sin(vUv.y * 17.0 + drift * 0.4)
  ) * 0.0017;
  // Broad crossing swells move the floor, rather than painting white wind bands.
  vec2 wp = vUv * aspect;
  float wt = uTime * (0.45 + uWind * 0.65);
  vec2 d1 = vec2(0.94, 0.34);
  vec2 d2 = vec2(-0.42, 0.91);
  vec2 d3 = vec2(0.68, -0.73);
  vec2 windSlope = (
    d1 * cos(dot(wp, d1) * 13.0 - wt * 1.5) +
    d2 * cos(dot(wp, d2) * 19.0 - wt * 1.1) * 0.5 +
    d3 * cos(dot(wp, d3) * 29.0 - wt * 1.9) * 0.22
  ) * uWind;
  slowMotion += windSlope * 0.009 * uRefract;
  // A separate top-to-bottom stream current, expressed as traveling light and refraction bands.
  float flowE = 0.0;
  vec2 sq = vUv * aspect;
  float meander = sin(sq.y * 3.4 - uTime * 0.38) * 0.11 + sin(sq.y * 7.6 - uTime * 0.54) * 0.035;
  float streamPhaseA = (sq.y + meander) * 36.0 + uTime * 2.4 + sin(sq.x * 7.0 + uTime * 0.18) * 1.5;
  float streamPhaseB = (sq.y + meander * 0.6) * 19.0 + uTime * 1.35 - sq.x * 11.0;
  float streamA = sin(streamPhaseA);
  float streamB = sin(streamPhaseB);
  float streamLight = pow(max(0.0, streamA * streamB), 5.0);
  normal += uStream * vec2(cos(streamPhaseA) * 0.10 + cos(streamPhaseB) * 0.07, cos(streamPhaseA) * 0.035 + cos(streamPhaseB) * 0.05);
  slowMotion += uStream * vec2(sin(sq.y * 4.0 - uTime * 0.45 + sq.x * 2.0) * 0.0035, sin(sq.y * 3.0 - uTime * 0.3) * 0.0018);
  flowE += streamLight * 0.65 * uStream;
  // Vortices: tangential swirl drags the refracted floor around a center.
  for (int v = 0; v < 3; v++) {
    if (v >= uVortexCount) break;
    vec4 vx = uVortex[v];
    vec2 vd = (vUv - vx.xy) * aspect;
    float vr = length(vd);
    float fall = exp(-vr * 5.5);
    vec2 tang = vec2(-vd.y, vd.x) / max(vr, 0.0001);
    slowMotion += tang * vx.w * 0.05 * fall - (vd / max(vr, 0.0001)) * vx.w * 0.006 * fall;
    normal += tang * vx.w * fall * sin(vr * 46.0 - uTime * 7.0) * 0.5;
    crests += vx.w * exp(-vr * 11.0) * 0.5;
  }
  for (int f = 0; f < 6; f++) {
    if (f >= uFlowCount) break;
    vec4 fl = uFlow[f];
    vec2 fd = (vUv - fl.xy) * aspect;
    float mag = length(fl.zw);
    if (mag < 0.001) continue;
    vec2 dir = fl.zw / mag;
    vec2 side = vec2(-dir.y, dir.x);
    float along = dot(fd, dir), across = dot(fd, side);
    float fall = exp(-across * across * 260.0) * exp(-along * along * 18.0);
    float streak = 0.5 + 0.5 * sin(along * 70.0 - uTime * 9.0 + across * 40.0);
    slowMotion -= dir * mag * 0.035 * fall * (0.6 + 0.4 * streak);
    normal += side * mag * fall * sin(across * 90.0 + along * 30.0 - uTime * 6.0) * 0.35;
    flowE += mag * fall * streak;
  }
  vec2 refracted = cover(vUv + slowMotion + normal * 0.016 * uRefract);
  vec3 bed = texture2D(uTexture, clamp(refracted, 0.001, 0.999)).rgb;

  // Moving light across an otherwise still sheet of water.
  float broadLight = 0.5 + 0.5 * sin(vUv.x * 5.7 + vUv.y * 3.8 - uTime * 0.13);
  vec3 waterTint = uTint;
  vec3 color = mix(bed, bed * vec3(0.73, 0.92, 0.96) + waterTint, 0.37);
  color += broadLight * vec3(0.012, 0.025, 0.023);

  // Wave gradients refract the floor and catch grazing light at each crest.
  float litEdge = max(0.0, dot(normal, normalize(vec2(-0.58, 0.82))));
  float darkEdge = max(0.0, dot(normal, normalize(vec2(0.58, -0.82))));
  color += vec3(0.30, 0.52, 0.53) * litEdge * 0.44;
  color -= vec3(0.08, 0.17, 0.19) * darkEdge * 0.28;
  color += vec3(0.18, 0.36, 0.37) * max(crests, 0.0) * 0.24;
  color += vec3(0.24, 0.42, 0.42) * sparkle * 0.45;
  float glint = pow(max(0.0, dot(normalize(vec3(-normal * 1.5, 1.0)), normalize(vec3(-0.4, 0.55, 0.75)))), 22.0);
  color += vec3(0.12, 0.23, 0.23) * glint * min(troughs, 1.0) * 0.32;

  // Foam remains on touch-generated crests, independent of wind.
  if (uFoam > 0.0) {
    float fn = 0.5 + 0.5 * sin(vUv.x * 190.0 + sin(vUv.y * 60.0 + uTime) * 3.0) * sin(vUv.y * 170.0 - uTime * 1.3 + sin(vUv.x * 50.0) * 2.0);
    float foam = smoothstep(0.28, 0.85, max(crests, 0.0) + troughs * 0.25) * fn;
    color = mix(color, vec3(0.9, 0.96, 0.96), clamp(foam * uFoam, 0.0, 0.8));
  }
  // Summer caustics.
  if (uCaustic > 0.0) {
    vec2 cq = refracted * 14.0;
    float ca = sin(cq.x + sin(cq.y * 1.3 + uTime * 0.7)) * sin(cq.y + sin(cq.x * 1.1 - uTime * 0.6));
    color += uLightColor * pow(abs(ca), 6.0) * uCaustic * 0.22;
  }
  // Day/night lighting and sun/moon reflection on the surface.
  color *= uAmbient * uSeasonTint;
  vec2 sd = (vUv - uSunPos + normal * 0.06 + windSlope * 0.008) * aspect;
  float sunSpot = exp(-length(sd) * uSunSize) + exp(-length(sd * vec2(1.0, 0.35)) * uSunSize * 2.2) * 0.35;
  color += uLightColor * sunSpot * (0.55 + min(troughs, 1.0) * 0.6);
  color += uLightColor * glint * min(troughs, 1.0) * 0.25;
  color += uStream * (vec3(0.045, 0.14, 0.12) * streamLight + vec3(0.012, 0.035, 0.03) * max(streamA, 0.0) * 0.15);
  // Basin depth: deeper center absorbs red/green light (Beer-Lambert).
  float depth = smoothstep(0.75, 0.0, length((vUv - 0.5) * vec2(0.95, 0.8)));
  color *= exp(-vec3(0.55, 0.18, 0.12) * depth * 0.6);
  float vignette = smoothstep(1.0, 0.16, length((vUv - 0.5) * vec2(0.95, 0.8)));
  color *= mix(0.72, 1.04, vignette);
  // Splash droplets and their shadows.
  color *= 1.0 - min(shadow * uSplash, 1.0) * 0.25;
  color = mix(color, vec3(0.85, 0.97, 0.97), min(splash * uSplash, 1.0) * 0.8);
  // Seasonal particles: petals / leaves float, snow falls.
  if (uPartAmount > 0.0) {
    for (int l = 0; l < 3; l++) {
      float fl = float(l);
      float sc = 5.0 + fl * 3.0;
      vec2 q = vUv * aspect * sc + normal * 0.4;
      q.y += uTime * uPartFall * (0.6 + fl * 0.3);
      q.x += sin(uTime * 0.3 + fl) * 0.4;
      vec2 cell = floor(q);
      float h = hash2(cell + fl * 17.0);
      if (h > uPartAmount) continue;
      vec2 f = fract(q) - 0.5 - (vec2(hash2(cell + 3.1), hash2(cell + 7.7)) - 0.5) * 0.6;
      float a = h * 6.28 + uTime * (h - 0.5);
      f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f;
      float shape = length(f * vec2(1.0, uPartFall > 0.5 ? 1.0 : 1.9));
      float sz = (0.05 + h * 0.06) * (uPartFall > 0.5 ? 1.0 : 1.7);
      float m = smoothstep(sz, sz * 0.5, shape);
      color = mix(color * (1.0 - smoothstep(sz * 1.6, sz, length(f + 0.03)) * 0.15), uPartColor * (0.7 + 0.5 * uAmbient), m * 0.9);
    }
  }
  // Winter frost at the edges.
  if (uFrost > 0.0) {
    float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float frost = smoothstep(0.06, 0.0, e + sin(vUv.x * 90.0) * sin(vUv.y * 70.0) * 0.012);
    color = mix(color, vec3(0.88, 0.95, 1.0), frost * uFrost);
  }
  if (uGlow > 0.001) {
    float energy = length(normal) * 1.1 + max(crests, 0.0) * 0.8 + flowE * 1.4;
    float speck = smoothstep(0.82, 1.0, hash2(floor(vUv * uResolution / 2.5) + floor(uTime * 6.0)));
    float lum = smoothstep(0.08, 1.6, energy) * (0.7 + 0.5 * speck);
    vec3 dark = color * vec3(0.18, 0.26, 0.36);
    vec3 neon = vec3(0.0, 0.96, 0.83) * lum + vec3(0.2, 0.5, 1.0) * lum * lum * 0.25;
    color = mix(color, dark + neon, uGlow);
  }
  gl_FragColor = vec4(color, 1.0);
}`;

type Ripple = { x: number; y: number; born: number; strength: number };
type Pointer = { x: number; y: number; down: number; last: number; moved: boolean };

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error("Water shader error:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export type Lighting = "default" | "day" | "sunset" | "night";
export type Season = "none" | "spring" | "summer" | "autumn" | "winter";
const LIGHTS: Record<Lighting, { color: number[]; ambient: number[]; sun: number[]; size: number }> = {
  default: { color: [0, 0, 0], ambient: [1, 1, 1], sun: [0.8, 0.85], size: 60 },
  day: { color: [0.55, 0.5, 0.38], ambient: [1.05, 1.04, 1.0], sun: [0.78, 0.82], size: 14 },
  sunset: { color: [0.85, 0.42, 0.2], ambient: [0.95, 0.7, 0.6], sun: [0.25, 0.9], size: 10 },
  night: { color: [0.55, 0.62, 0.75], ambient: [0.22, 0.28, 0.42], sun: [0.7, 0.8], size: 22 },
};
const SEASONS: Record<Season, { color: number[]; amount: number; fall: number; caustic: number; frost: number; tint: number[] }> = {
  none: { color: [1, 1, 1], amount: 0, fall: 0, caustic: 0, frost: 0 , tint: [1, 1, 1] },
  spring: { color: [1, 0.72, 0.82], amount: 0.16, fall: 0.06, caustic: 0.3, frost: 0 , tint: [1.03, 1.0, 0.98] },
  summer: { color: [1, 1, 1], amount: 0, fall: 0, caustic: 2.2, frost: 0 , tint: [1.08, 1.06, 0.95] },
  autumn: { color: [0.95, 0.5, 0.15], amount: 0.1, fall: 0.05, caustic: 0.2, frost: 0 , tint: [1.08, 0.92, 0.78] },
  winter: { color: [0.97, 0.98, 1], amount: 0.22, fall: 0.9, caustic: 0, frost: 0.6 , tint: [0.9, 0.97, 1.08] },
};

export type WaterPhysics = { strength: number; speed: number; refraction: number; wind: number };
export type Quality = "auto" | "low" | "medium" | "high" | "ultra";
const QLEVELS = ["low", "medium", "high", "ultra"] as const;
const QCFG = { low: { dpr: 0.6, max: 12 }, medium: { dpr: 1, max: 20 }, high: { dpr: 1.5, max: 32 }, ultra: { dpr: 2, max: 32 } };
export const DEFAULT_PHYSICS: WaterPhysics = { strength: 1, speed: 1, refraction: 1, wind: 0 };
export type WaterBackground = { url: string; kind: "image" | "video" };

export function WaterSurface({ rain, clearRef, params = DEFAULT_PARAMS, background = null, onBackgroundError, lighting = "default", season = "none", physics = DEFAULT_PHYSICS, quality = "auto", foam = 1, onFps, vortex = false, vortexShared, glow = false, flow = false, streamMode = false }: { glow?: boolean; flow?: boolean; streamMode?: boolean; quality?: Quality; foam?: number; onFps?: (fps: number, level: Exclude<Quality, "auto">) => void; physics?: WaterPhysics; lighting?: Lighting; season?: Season; rain: boolean; clearRef: React.MutableRefObject<(() => void) | null>; params?: WaterParams; background?: WaterBackground | null; onBackgroundError?: () => void; vortex?: boolean; vortexShared?: React.MutableRefObject<{ x: number; y: number; s: number }[]> }) {
  const sceneRef = useRef({ lighting, season });
  sceneRef.current = { lighting, season };
  const physRef = useRef(physics);
  physRef.current = physics;
  const qRef = useRef({ quality, foam, onFps });
  qRef.current = { quality, foam, onFps };
  const paramsRef = useRef(params);
  useEffect(() => { paramsRef.current = params; }, [params]);
  const bgRef = useRef(background);
  const onErrorRef = useRef(onBackgroundError);
  onErrorRef.current = onBackgroundError;
  const loadRef = useRef<((bg: WaterBackground | null) => void) | null>(null);
  useEffect(() => { bgRef.current = background; loadRef.current?.(background); }, [background]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [contextEpoch, setContextEpoch] = useState(0);
  const rainRef = useRef(rain);
  useEffect(() => { rainRef.current = rain; }, [rain]);
  const vortexModeRef = useRef(vortex);
  vortexModeRef.current = vortex;
  const fxRef = useRef({ glow, flow, streamMode });
  fxRef.current = { glow, flow, streamMode };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    if (!gl) return;
    const highpFmt = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    const resolvedFragmentSource =
      highpFmt && highpFmt.precision > 0
        ? fragmentSource
        : fragmentSource.replace("precision highp float;", "precision mediump float;");
    const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, resolvedFragmentSource);
    if (!vertex || !fragment) return;
    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Water program error:", gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const resolution = gl.getUniformLocation(program, "uResolution");
    const imageSize = gl.getUniformLocation(program, "uImageSize");
    const time = gl.getUniformLocation(program, "uTime");
    const count = gl.getUniformLocation(program, "uRippleCount");
    const ripplesUniform = gl.getUniformLocation(program, "uRipples[0]");
    const u = (n: string) => gl.getUniformLocation(program, n);
    const uSpeed = u("uSpeed"), uFreq = u("uFreq"), uDecay = u("uDecay"), uReflect = u("uReflect"), uSplash = u("uSplash"), uRefract = u("uRefract"), uTint = u("uTint"), uStrength = u("uStrength"), uWind = u("uWind");
    const ph = { ...physRef.current };
    const uLightColor = u("uLightColor"), uAmbient = u("uAmbient"), uSunPos = u("uSunPos"), uSunSize = u("uSunSize"), uPartColor = u("uPartColor"), uPartAmount = u("uPartAmount"), uPartFall = u("uPartFall"), uCaustic = u("uCaustic"), uFrost = u("uFrost"), uSeasonTint = u("uSeasonTint");
    const data = new Float32Array(MAX_RIPPLES * 4);
    const uVortexLoc = u("uVortex[0]"), uVortexCountLoc = u("uVortexCount");
    const vdata = new Float32Array(12);
    type Vortex = { x: number; y: number; s: number; t: number; born: number; sticky: boolean; fed: boolean };
    const vortices: Vortex[] = [];
    const spawnVortex = (x: number, y: number, now: number) => {
      if (vortices.length >= 3) vortices.shift();
      vortices.push({ x, y, s: 0, t: 1.2, born: now, sticky: true, fed: false });
    };
    let videoFresh = true;
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program, "uTexture"), 0);

    let animation = 0;
    let loaded = false;
    let disposed = false;
    let ripples: Ripple[] = [];
    let rainAt = 0;
    const pointers = new Map<number, Pointer & { px: number; py: number }>();
    let flows: { x: number; y: number; dx: number; dy: number; born: number }[] = [];
    const uFlowL = gl.getUniformLocation(program, "uFlow[0]"), uFlowC = gl.getUniformLocation(program, "uFlowCount"), uGlowL = gl.getUniformLocation(program, "uGlow"), uStreamL = gl.getUniformLocation(program, "uStream");
    let glowV = 0, streamV = 0;
    const fdata = new Float32Array(24);
    const clock = () => performance.now() / 1000;
    const add = (x: number, y: number, strength: number) => {
      ripples.push({ x, y, born: clock(), strength });
      if (ripples.length > MAX_RIPPLES) ripples.shift();
    };
    clearRef.current = () => { ripples = []; };

    const coords = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (event.clientX - rect.left) / rect.width, y: 1 - (event.clientY - rect.top) / rect.height };
    };
    const down = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      const { x, y } = coords(event);
      const now = clock();
      pointers.set(event.pointerId, { x, y, px: x, py: y, down: now, last: now, moved: false });
      add(x, y, 0.92);
      if (vortexModeRef.current) spawnVortex(x, y, now);
    };
    const move = (event: PointerEvent) => {
      const pointer = pointers.get(event.pointerId);
      if (!pointer) return;
      const { x, y } = coords(event);
      const distance = Math.hypot((x - pointer.x) * canvas.clientWidth, (y - pointer.y) * canvas.clientHeight);
      if (distance > 5) pointer.moved = true;
      pointer.x = x;
      pointer.y = y;
      const now = clock();
      if (fxRef.current.flow && distance > 4) {
        const dx = (x - pointer.px) * canvas.clientWidth / 900, dy = (y - pointer.py) * canvas.clientHeight / 900;
        const k = Math.min(1.6, Math.hypot(dx, dy) * 40);
        const m = Math.hypot(dx, dy) || 1;
        flows.push({ x, y, dx: dx / m * k, dy: dy / m * k, born: now });
        if (flows.length > 6) flows.shift();
        pointer.px = x; pointer.py = y;
      }
      if (distance > 8 && now - pointer.last > 0.045) {
        add(x, y, 0.55);
        pointer.last = now;
      }
    };
    const up = (event: PointerEvent) => { pointers.delete(event.pointerId); };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);

    // Weak devices start gentle and may only climb to medium; big screens get full quality.
    const cap = getCapability();
    let level: (typeof QLEVELS)[number] = qRef.current.quality === "auto" ? QLEVELS[cap.autoStart] ?? "medium" : qRef.current.quality;
    let frames = 0, fpsAt = performance.now(), good = 0;
    const uFoam = gl.getUniformLocation(program, "uFoam");
    const resize = () => {
      // DPR is bounded by the chosen level AND by screen area, so retina/4K panels never explode the buffer.
      const ratio = Math.min(window.devicePixelRatio || 1, QCFG[level].dpr, cap.maxDpr);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(resolution, width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    let video: HTMLVideoElement | null = null;
    const upload = (src: TexImageSource, w: number, h: number) => {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      gl.uniform2f(imageSize, w, h);
      loaded = true;
      canvas.classList.add("water-ready");
    };
    const load = (bg: WaterBackground | null) => {
      if (video) { video.pause(); video.removeAttribute("src"); video.load(); video = null; }
      const url = bg?.url ?? waterBed;
      const fail = () => { if (!disposed) onErrorRef.current?.(); };
      const isRemote = /^https?:\/\//i.test(url);
      if (bg?.kind === "video") {
        const v = document.createElement("video");
        if (isRemote) v.crossOrigin = "anonymous";
        v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
        v.src = url;
        const rvfc = (v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback;
        if (rvfc) { const tick = () => { if (video !== v) return; videoFresh = true; rvfc.call(v, tick); }; rvfc.call(v, tick); }
        let lastT = -1;
        if (!rvfc) v.ontimeupdate = null, (v as unknown as { _poll: () => void })._poll = () => { if (v.currentTime !== lastT) { lastT = v.currentTime; videoFresh = true; } };
        v.onloadeddata = () => {
          if (disposed || video !== v) return;
          try { upload(v, v.videoWidth, v.videoHeight); } catch { fail(); }
        };
        v.onerror = fail;
        video = v;
        v.play().catch(() => {});
        return;
      }
      const img = new Image();
      if (isRemote) img.crossOrigin = "anonymous";
      img.onload = () => {
        if (disposed || video) return;
        try { upload(img, img.width, img.height); } catch { fail(); }
      };
      img.onerror = fail;
      img.src = url;
    };
    loadRef.current = load;
    load(bgRef.current);

    const frame = () => {
      animation = requestAnimationFrame(frame);
      if (!loaded || document.hidden) return;
      const q = qRef.current;
      if (q.quality !== "auto" && q.quality !== level) { level = q.quality; resize(); }
      frames++;
      const pn = performance.now();
      if (pn - fpsAt >= 1000) {
        const fps = Math.round(frames * 1000 / (pn - fpsAt)); frames = 0; fpsAt = pn;
        if (q.quality === "auto") {
          const i = QLEVELS.indexOf(level);
          if (fps < 45 && i > 0) { level = QLEVELS[i - 1] ?? "low"; resize(); good = 0; }
          else if (fps >= 57 && i < cap.autoMax) {
            if (++good >= 3) { level = QLEVELS[i + 1] ?? "high"; resize(); good = 0; }
          } else { good = 0; }
        }
        q.onFps?.(fps, level);
      }
      gl.uniform1f(uFoam, q.foam);
      glowV += ((fxRef.current.glow ? 1 : 0) - glowV) * 0.05;
      gl.uniform1f(uGlowL, glowV);
      streamV += ((fxRef.current.streamMode ? 1 : 0) - streamV) * 0.04;
      gl.uniform1f(uStreamL, streamV);
      { const t = clock(); flows = flows.filter((f) => t - f.born < 2.5); fdata.fill(0);
        flows.forEach((f, i) => { const k = Math.max(0, 1 - (t - f.born) / 2.5); fdata.set([f.x, f.y, f.dx * k, f.dy * k], i * 4); });
        gl.uniform4fv(uFlowL, fdata); gl.uniform1i(uFlowC, flows.length); }
      const poll = (video as unknown as { _poll?: () => void } | null)?._poll; poll?.();
      if (video && video.readyState >= 2 && videoFresh) {
        videoFresh = false;
        try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video); } catch { /* tainted */ }
      }
      const now = clock();
      ripples = ripples.filter((ripple) => now - ripple.born < LIFETIME);
      if (ripples.length > QCFG[level].max) ripples = ripples.slice(-QCFG[level].max);
      pointers.forEach((pointer) => {
        if (now - pointer.down > 0.2 && now - pointer.last > 0.13) {
          add(pointer.x, pointer.y, pointer.moved ? 0.52 : 0.78);
          pointer.last = now;
        }
      });
      // Vortices: holding still spins one up, releasing lets it wind down.
      pointers.forEach((pointer) => {
        if (now - pointer.down > 0.45 && !pointer.moved) {
          let vt = vortices.find((v) => !v.sticky && Math.hypot(v.x - pointer.x, v.y - pointer.y) < 0.07);
          if (!vt) {
            if (vortices.length >= 3) vortices.shift();
            vt = { x: pointer.x, y: pointer.y, s: 0, t: 0, born: now, sticky: false, fed: false };
            vortices.push(vt);
          }
          vt.x += (pointer.x - vt.x) * 0.25; vt.y += (pointer.y - vt.y) * 0.25;
          vt.t = Math.min(1.35, vt.t + 0.02); vt.fed = true;
        }
      });
      for (const v of vortices) {
        if (!v.fed) v.t = Math.max(0, v.t - 0.05);
        if (v.sticky && now - v.born > 8) v.t = Math.max(0, v.t - 0.03);
        v.fed = false;
        v.s += (v.t - v.s) * 0.07;
      }
      for (let i = vortices.length - 1; i >= 0; i--) if (vortices[i]!.s < 0.02 && vortices[i]!.t <= 0) vortices.splice(i, 1);
      if (rainRef.current && now > rainAt) {
        add(0.06 + Math.random() * 0.88, 0.06 + Math.random() * 0.88, 0.25 + Math.random() * 0.24);
        rainAt = now + (0.25 + Math.random() * 0.58) / paramsRef.current.rain;
      }
      gl.uniform1f(time, now);
      const pr = paramsRef.current;
      const tg = physRef.current;
      (Object.keys(ph) as (keyof WaterPhysics)[]).forEach((k) => { ph[k] += (tg[k] - ph[k]) * 0.08; });
      gl.uniform1f(uStrength, ph.strength); gl.uniform1f(uWind, ph.wind);
      gl.uniform1f(uSpeed, pr.speed * ph.speed); gl.uniform1f(uFreq, pr.frequency); gl.uniform1f(uDecay, pr.decay);
      gl.uniform1f(uReflect, pr.reflection); gl.uniform1f(uSplash, pr.splash); gl.uniform1f(uRefract, pr.refraction * ph.refraction);
      gl.uniform3f(uTint, pr.tint[0], pr.tint[1], pr.tint[2]);
      gl.uniform1i(count, ripples.length);
      const sc = sceneRef.current, L = LIGHTS[sc.lighting], S = SEASONS[sc.season];
      gl.uniform3fv(uLightColor, L.color); gl.uniform3fv(uAmbient, L.ambient); gl.uniform2fv(uSunPos, L.sun); gl.uniform1f(uSunSize, L.size);
      gl.uniform3fv(uPartColor, S.color); gl.uniform1f(uPartAmount, S.amount); gl.uniform1f(uPartFall, S.fall); gl.uniform1f(uCaustic, S.caustic); gl.uniform1f(uFrost, S.frost); gl.uniform3fv(uSeasonTint, S.tint);
      data.fill(0);
      ripples.forEach((ripple, index) => data.set([ripple.x, ripple.y, ripple.born, ripple.strength], index * 4));
      gl.uniform4fv(ripplesUniform, data);
      vdata.fill(0);
      vortices.forEach((v, i) => { if (i < 3) vdata.set([v.x, v.y, v.born, v.s], i * 4); });
      gl.uniform1i(uVortexCountLoc, Math.min(vortices.length, 3));
      gl.uniform4fv(uVortexLoc, vdata);
      const shared = vortexShared?.current;
      if (shared) { shared.splice(0, shared.length); vortices.forEach((v) => shared.push({ x: v.x, y: v.y, s: v.s })); }
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    animation = requestAnimationFrame(frame);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(animation);
    };
    const onContextRestored = () => {
      if (!disposed) setContextEpoch((epoch) => epoch + 1);
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    return () => {
      disposed = true;
      cancelAnimationFrame(animation);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      clearRef.current = null;
      loadRef.current = null;
      if (video) video.pause();
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    };
  }, [clearRef, contextEpoch]);

  return <div className="water-stage"><img src={waterBed} alt="" aria-hidden="true" className="water-fallback" width={1536} height={1024} /><canvas ref={canvasRef} className="water-canvas" aria-label="Interactive water surface" /></div>;
}
