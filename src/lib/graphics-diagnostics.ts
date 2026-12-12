import { getCapability } from "@/lib/device-capability";

export type GraphicsDiagnosticsReport = {
  webglSupported: boolean;
  webgl2Supported: boolean;
  renderer: string;
  vendor: string;
  maxTextureSize: number;
  highpFragmentPrecision: boolean;
  canvas2dSupported: boolean;
  webAudioSupported: boolean;
  devicePixelRatio: number;
  tier: "low" | "mid" | "high";
  maxFish: number;
};

export function collectGraphicsDiagnostics(): GraphicsDiagnosticsReport {
  const cap = getCapability();
  const canvas = document.createElement("canvas");
  const gl =
    canvas.getContext("webgl", { alpha: false, preserveDrawingBuffer: true }) ??
    (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
  const gl2 = canvas.getContext("webgl2");
  const ctx2d = canvas.getContext("2d");

  let renderer = "Unavailable";
  let vendor = "Unavailable";
  let maxTextureSize = 0;
  let highpFragmentPrecision = false;

  if (gl) {
    maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0;
    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    if (debugInfo) {
      renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? "WebGL");
      vendor = String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) ?? "Unknown");
    } else {
      renderer = String(gl.getParameter(gl.RENDERER) ?? "WebGL");
      vendor = String(gl.getParameter(gl.VENDOR) ?? "Unknown");
    }
    const fmt = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    highpFragmentPrecision = Boolean(fmt && fmt.precision > 0);
  }

  const audioCtor =
    typeof window !== "undefined" && ("AudioContext" in window || "webkitAudioContext" in window);

  return {
    webglSupported: Boolean(gl),
    webgl2Supported: Boolean(gl2),
    renderer,
    vendor,
    maxTextureSize,
    highpFragmentPrecision,
    canvas2dSupported: Boolean(ctx2d),
    webAudioSupported: Boolean(audioCtor),
    devicePixelRatio: typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
    tier: cap.tier,
    maxFish: cap.maxFish,
  };
}

export function formatDiagnosticsSummary(report: GraphicsDiagnosticsReport): string {
  return [
    `WebGL: ${report.webglSupported ? "OK" : "FAIL"}`,
    `Canvas2D: ${report.canvas2dSupported ? "OK" : "FAIL"}`,
    `Audio: ${report.webAudioSupported ? "OK" : "FAIL"}`,
    `highp: ${report.highpFragmentPrecision ? "OK" : "NO"}`,
    `DPR: ${report.devicePixelRatio.toFixed(2)}`,
    `MaxTex: ${report.maxTextureSize}`,
    `Tier: ${report.tier.toUpperCase()}`,
  ].join(" · ");
}
