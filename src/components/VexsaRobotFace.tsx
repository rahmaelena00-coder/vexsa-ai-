import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Language } from "../types";
import { subscribeRobotMouthLevel } from "../lib/voiceCall";

export const VEXSA_AVATAR_SRC =
  "/assets/aistudio/Meta_AI_AQP-YwMh9h3Va4ZvzyaSJXqYxmNcV58pHgHwsL3Kjw1RDBNSG6Hu7pjjT4dEfKOVTIF6gMbMg06t87uw19c0gCOH_20261211_103420_c77995a6.jpg";

const CANVAS_SIZE = 768;
const CALIB_SIZE = 384;
const BLINK_PERIOD_MS = 4000;
const BLINK_CLOSE_MS = 135;
const BLINK_HOLD_MS = 30;
const BLINK_OPEN_MS = 185;
const BLINK_TOTAL_MS = BLINK_CLOSE_MS + BLINK_HOLD_MS + BLINK_OPEN_MS;
const MOUTH_SAMPLES = 44;
const TARGET_FRAME_MS = 1000 / 30;

let cachedAvatarBase: { srcCanvas: HTMLCanvasElement; rig: FaceRig | null } | null = null;

interface EyeRig {
  xL: number;
  xR: number;
  yL: number;
  yR: number;
  cx: number;
  yTop: number;
  yBottom: number;
  lidColorTop: string;
  lidColorBottom: string;
  lashWingSide: "left" | "right";
}

interface MouthRig {
  xL: number;
  xR: number;
  yUpperTop: number[];
  ySeam: number[];
  yLowerBottom: number[];
  yPhiltrumTop: number;
  yChinAnchor: number;
}

interface FaceRig {
  leftEye: EyeRig;
  rightEye: EyeRig;
  mouth: MouthRig;
}

interface VexsaRobotFaceProps {
  isSpeaking: boolean;
  isThinking: boolean;
  hasReply: boolean;
  speechBlocked: boolean;
  speechError?: string | null;
  language: Language;
  onPressFace: () => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothArray(arr: number[], radius = 2): number[] {
  const out = new Array<number>(arr.length);
  for (let i = 0; i < arr.length; i++) {
    let sum = 0;
    let weightSum = 0;
    for (let k = -radius; k <= radius; k++) {
      const idx = clamp(i + k, 0, arr.length - 1);
      const w = radius + 1 - Math.abs(k);
      sum += arr[idx] * w;
      weightSum += w;
    }
    out[i] = sum / weightSum;
  }
  return out;
}

function getPixelRgb(
  data: Uint8ClampedArray,
  size: number,
  nx: number,
  ny: number
): [number, number, number] {
  const x = clamp(Math.round(nx * (size - 1)), 0, size - 1);
  const y = clamp(Math.round(ny * (size - 1)), 0, size - 1);
  const idx = (y * size + x) * 4;
  return [data[idx], data[idx + 1], data[idx + 2]];
}

function sampleAverageRgb(
  data: Uint8ClampedArray,
  size: number,
  nx: number,
  ny: number,
  halfW = 0.012,
  halfH = 0.006
): [number, number, number] {
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  for (let gy = -2; gy <= 2; gy++) {
    for (let gx = -2; gx <= 2; gx++) {
      const [r, g, b] = getPixelRgb(
        data,
        size,
        nx + (gx / 2) * halfW,
        ny + (gy / 2) * halfH
      );
      if (r + g + b > 260) {
        rSum += r;
        gSum += g;
        bSum += b;
        count += 1;
      }
    }
  }
  if (count === 0) return [230, 223, 217];
  return [
    Math.round(rSum / count),
    Math.round(gSum / count),
    Math.round(bSum / count),
  ];
}

function calibrateEye(
  data: Uint8ClampedArray,
  size: number,
  prior: {
    xL: number;
    xR: number;
    yL: number;
    yR: number;
    cx: number;
    cy: number;
    yTop: number;
    yBottom: number;
    lashWingSide: "left" | "right";
  }
): EyeRig {
  const xStart = Math.floor((prior.xL + 0.01) * size);
  const xEnd = Math.ceil((prior.xR - 0.01) * size);
  const yStart = Math.floor((prior.yTop - 0.015) * size);
  const yEnd = Math.ceil((prior.yBottom + 0.015) * size);

  let bxSum = 0;
  let bySum = 0;
  let bCount = 0;
  for (let y = yStart; y <= yEnd; y++) {
    for (let x = xStart; x <= xEnd; x++) {
      const idx = (y * size + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (b > 115 && b - r > 55 && g < b + 15) {
        bxSum += x;
        bySum += y;
        bCount += 1;
      }
    }
  }

  const irisCx = bCount > 15 ? clamp(bxSum / bCount / size, prior.cx - 0.018, prior.cx + 0.018) : prior.cx;
  const irisCy = bCount > 15 ? clamp(bySum / bCount / size, prior.cy - 0.018, prior.cy + 0.018) : prior.cy;

  // Walk upward from iris center to locate upper lash band
  let yTop = prior.yTop;
  let sawDarkUpper = false;
  let lashTopEdge = prior.yTop - 0.014;
  for (let yi = Math.round(irisCy * size); yi >= Math.round((prior.yTop - 0.03) * size); yi--) {
    const [r, g, b] = getPixelRgb(data, size, irisCx, yi / size);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const isIrisBlue = b > 95 && b - r > 40;
    const isDarkLash = lum < 52 && !isIrisBlue;
    if (!sawDarkUpper && isDarkLash && yi / size < irisCy - 0.02) {
      sawDarkUpper = true;
      yTop = clamp(yi / size, prior.yTop - 0.014, prior.yTop + 0.014);
    } else if (sawDarkUpper && lum > 135) {
      lashTopEdge = clamp(yi / size, prior.yTop - 0.028, yTop - 0.006);
      break;
    }
  }

  // Walk downward from iris center to find lower eye rim
  let yBottom = prior.yBottom;
  for (let yi = Math.round((irisCy + 0.022) * size); yi <= Math.round((prior.yBottom + 0.022) * size); yi++) {
    const [r, g, b] = getPixelRgb(data, size, irisCx, yi / size);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum < 95 && b - r < 35) {
      yBottom = clamp(yi / size, prior.yBottom - 0.014, prior.yBottom + 0.014);
      break;
    }
  }

  const [tr, tg, tb] = sampleAverageRgb(data, size, irisCx, lashTopEdge - 0.014);
  const br = Math.max(0, tr - 26);
  const bg = Math.max(0, tg - 30);
  const bb = Math.max(0, tb - 28);

  return {
    xL: prior.xL,
    xR: prior.xR,
    yL: prior.yL,
    yR: prior.yR,
    cx: irisCx,
    yTop,
    yBottom,
    lidColorTop: `rgb(${tr}, ${tg}, ${tb})`,
    lidColorBottom: `rgb(${br}, ${bg}, ${bb})`,
    lashWingSide: prior.lashWingSide,
  };
}

function calibrateMouth(data: Uint8ClampedArray, size: number): MouthRig {
  const searchX0 = Math.floor(0.432 * size);
  const searchX1 = Math.ceil(0.584 * size);
  const searchY0 = Math.floor(0.618 * size);
  const searchY1 = Math.ceil(0.694 * size);

  let minX = size;
  let maxX = 0;
  for (let y = searchY0; y <= searchY1; y++) {
    for (let x = searchX0; x <= searchX1; x++) {
      const idx = (y * size + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      // Detects both rosy-pink and purple-tinted lips accurately
      const isLipTone = (r - g > 34 && r > 110) || (r > 100 && b > 100 && r + b - 2 * g > 55);
      if (isLipTone) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }

  const xL = minX < maxX ? clamp(minX / size - 0.004, 0.436, 0.456) : 0.445;
  const xR = minX < maxX ? clamp(maxX / size + 0.004, 0.560, 0.582) : 0.571;
  const yCornerL = 0.631;
  const yCornerR = 0.634;

  const rawUpperTop = new Array<number>(MOUTH_SAMPLES);
  const rawSeam = new Array<number>(MOUTH_SAMPLES);
  const rawLowerBottom = new Array<number>(MOUTH_SAMPLES);

  for (let i = 0; i < MOUTH_SAMPLES; i++) {
    const u = i / (MOUTH_SAMPLES - 1);
    const nx = lerp(xL, xR, u);
    const arch = Math.sin(u * Math.PI);
    const priorSeam = lerp(yCornerL, yCornerR, u) + 0.022 * arch;

    let bestSeam = priorSeam;
    let bestScore = Infinity;
    const bandHalf = 0.011;
    const yA = Math.floor((priorSeam - bandHalf) * size);
    const yB = Math.ceil((priorSeam + bandHalf) * size);
    for (let y = yA; y <= yB; y++) {
      const ny = y / size;
      const [r, g, b] = getPixelRgb(data, size, nx, ny);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const distPenalty = Math.abs(ny - priorSeam) * 2600;
      const score = lum + distPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestSeam = ny;
      }
    }

    const priorTop = bestSeam - (0.003 + 0.010 * arch);
    const priorBot = bestSeam + (0.004 + 0.019 * arch);

    let detectedTop = priorTop;
    for (let y = Math.round(bestSeam * size) - 1; y >= Math.round((priorTop - 0.009) * size); y--) {
      const [r, g, b] = getPixelRgb(data, size, nx, y / size);
      const isLip = (r - g > 28 && r > 105) || (r + b - 2 * g > 48);
      if (!isLip) {
        detectedTop = clamp(y / size, priorTop - 0.006, bestSeam - 0.002);
        break;
      }
    }

    let detectedBot = priorBot;
    for (let y = Math.round(bestSeam * size) + 1; y <= Math.round((priorBot + 0.010) * size); y++) {
      const [r, g, b] = getPixelRgb(data, size, nx, y / size);
      const isLip = (r - g > 24 && r > 100) || (r + b - 2 * g > 42);
      if (!isLip) {
        detectedBot = clamp(y / size, bestSeam + 0.003, Math.min(0.686, priorBot + 0.006));
        break;
      }
    }

    rawSeam[i] = lerp(priorSeam, bestSeam, 0.72);
    rawUpperTop[i] = detectedTop;
    rawLowerBottom[i] = detectedBot;
  }

  const ySeam = smoothArray(rawSeam, 3);
  const yUpperTop = smoothArray(rawUpperTop, 3);
  const yLowerBottom = smoothArray(rawLowerBottom, 3);
  const minUpper = Math.min(...yUpperTop);

  return {
    xL,
    xR,
    yUpperTop,
    ySeam,
    yLowerBottom,
    yPhiltrumTop: Math.max(0.606, minUpper - 0.020),
    yChinAnchor: 0.706, // Safely above the ornate gold chin medallion
  };
}

function calibrateFaceRig(img: HTMLImageElement): FaceRig {
  const c = document.createElement("canvas");
  c.width = CALIB_SIZE;
  c.height = CALIB_SIZE;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Unable to initialize avatar calibration canvas");
  }
  ctx.drawImage(img, 0, 0, CALIB_SIZE, CALIB_SIZE);
  const data = ctx.getImageData(0, 0, CALIB_SIZE, CALIB_SIZE).data;

  const leftEye = calibrateEye(data, CALIB_SIZE, {
    xL: 0.360,
    xR: 0.470,
    yL: 0.486,
    yR: 0.518,
    cx: 0.422,
    cy: 0.491,
    yTop: 0.453,
    yBottom: 0.526,
    lashWingSide: "left",
  });

  const rightEye = calibrateEye(data, CALIB_SIZE, {
    xL: 0.553,
    xR: 0.659,
    yL: 0.521,
    yR: 0.493,
    cx: 0.598,
    cy: 0.496,
    yTop: 0.458,
    yBottom: 0.529,
    lashWingSide: "right",
  });

  const mouth = calibrateMouth(data, CALIB_SIZE);
  return { leftEye, rightEye, mouth };
}

function computeBlinkProgress(elapsedMs: number): number {
  const phase = elapsedMs % BLINK_PERIOD_MS;
  const startOffset = BLINK_PERIOD_MS - BLINK_TOTAL_MS;
  if (phase < startOffset) return 0;
  const t = phase - startOffset;
  if (t < BLINK_CLOSE_MS) {
    const p = t / BLINK_CLOSE_MS;
    return p * p; // Crisp natural fast lid drop
  }
  if (t < BLINK_CLOSE_MS + BLINK_HOLD_MS) {
    return 1;
  }
  const p = (t - BLINK_CLOSE_MS - BLINK_HOLD_MS) / BLINK_OPEN_MS;
  return 1 - Math.pow(p, 0.72); // Smooth slightly softer lid reopen
}

function drawBlinkingEye(
  ctx: CanvasRenderingContext2D,
  srcCanvas: HTMLCanvasElement,
  eye: EyeRig,
  blink: number,
  size: number
): void {
  if (blink <= 0.008) return;

  const xL = eye.xL * size;
  const xR = eye.xR * size;
  const yL = eye.yL * size;
  const yR = eye.yR * size;
  const cx = eye.cx * size;
  const yTop = eye.yTop * size;
  const yBot = eye.yBottom * size;
  const eyeW = xR - xL;
  const eyeH = Math.max(8, yBot - yTop);

  // Control points tracing the eye's actual upper & lower almond rims
  const topCtrlY = yTop - eyeH * 0.44;
  const botCtrlY = yBot + eyeH * 0.24;

  const evalTop = (u: number) =>
    (1 - u) * (1 - u) * yL + 2 * (1 - u) * u * topCtrlY + u * u * yR;
  const evalBot = (u: number) =>
    (1 - u) * (1 - u) * yL + 2 * (1 - u) * u * botCtrlY + u * u * yR;

  const pad = eyeH * 0.14;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(xL - 2, yL);
  ctx.quadraticCurveTo(cx, topCtrlY - pad, xR + 2, yR);
  ctx.quadraticCurveTo(cx, botCtrlY + pad, xL - 2, yL);
  ctx.closePath();
  ctx.clip();

  const upperFrac = blink * 0.87;
  const lowerFrac = blink * 0.13;
  const strips = 26;
  const stripW = eyeW / strips;
  const lidTexOffset = eyeH * 0.34;
  const lidTexH = eyeH * 0.26;
  const underTexH = eyeH * 0.22;

  for (let i = 0; i < strips; i++) {
    const u = (i + 0.5) / strips;
    const sx = xL + i * stripW;
    const yt = evalTop(u);
    const yb = evalBot(u);
    const yMeetTop = lerp(yt, yb, upperFrac);
    const yMeetBot = lerp(yb, yt, lowerFrac);

    // Pull real porcelain upper-eyelid skin downward across the eye
    const drawHTop = yMeetTop - (yt - pad);
    if (drawHTop > 0.5) {
      ctx.drawImage(
        srcCanvas,
        sx,
        Math.max(0, yt - lidTexOffset - lidTexH),
        stripW + 1.4,
        lidTexH,
        sx - 0.6,
        yt - pad,
        stripW + 1.8,
        drawHTop + 1.2
      );
    }

    // Lift a delicate sliver of the lower cheek rim upward as the eye closes
    const drawHBot = yb + pad - yMeetBot;
    if (drawHBot > 0.5) {
      ctx.drawImage(
        srcCanvas,
        sx,
        Math.min(size - underTexH - 1, yb + eyeH * 0.08),
        stripW + 1.4,
        underTexH,
        sx - 0.6,
        yMeetBot - 0.5,
        stripW + 1.8,
        drawHBot + 1.2
      );
    }
  }

  // Soft spherical porcelain shading over the descending upper eyelid
  const topGrad = ctx.createLinearGradient(cx, yTop - pad, cx, lerp(yTop, yBot, upperFrac));
  topGrad.addColorStop(0, "rgba(248, 244, 240, 0.22)");
  topGrad.addColorStop(0.68, eye.lidColorTop.replace("rgb(", "rgba(").replace(")", ", 0.36)"));
  topGrad.addColorStop(1, eye.lidColorBottom.replace("rgb(", "rgba(").replace(")", ", 0.62)"));

  ctx.beginPath();
  ctx.moveTo(xL - 3, yL);
  ctx.quadraticCurveTo(cx, topCtrlY - pad, xR + 3, yR);
  for (let i = strips; i >= 0; i--) {
    const u = i / strips;
    const px = lerp(xL - 2, xR + 2, u);
    const py = lerp(evalTop(u), evalBot(u), upperFrac);
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = topGrad;
  ctx.fill();

  // Subtle shadow cast by the descending upper lid on the eye just beneath
  if (blink < 0.96) {
    ctx.beginPath();
    for (let i = 0; i <= strips; i++) {
      const u = i / strips;
      const px = lerp(xL, xR, u);
      const py = lerp(evalTop(u), evalBot(u), upperFrac) + 2.2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = "rgba(18, 12, 22, 0.32)";
    ctx.lineWidth = Math.max(2, eyeH * 0.08);
    ctx.lineCap = "round";
    ctx.stroke();
  }

  // Natural dark curved upper eyelash line moving seamlessly with the eyelid
  ctx.beginPath();
  for (let i = 0; i <= strips; i++) {
    const u = i / strips;
    const px = lerp(xL, xR, u);
    const py = lerp(evalTop(u), evalBot(u), upperFrac);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = "#171317";
  ctx.lineWidth = Math.max(2.6, eyeH * (0.095 + 0.025 * blink));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.restore();
}

function drawTalkingMouth(
  ctx: CanvasRenderingContext2D,
  srcCanvas: HTMLCanvasElement,
  mouth: MouthRig,
  open: number,
  size: number
): void {
  if (open <= 0.01) return;

  const n = mouth.ySeam.length;
  const xL = mouth.xL * size;
  const xR = mouth.xR * size;
  const mouthW = xR - xL;
  const maxDrop = 0.031 * size;
  const yPhiltrumTop = mouth.yPhiltrumTop * size;
  const yChinAnchor = mouth.yChinAnchor * size;

  const xs = new Array<number>(n);
  const yUp = new Array<number>(n);
  const yLo = new Array<number>(n);
  const ySeamPx = new Array<number>(n);
  const yLowerBotPx = new Array<number>(n);

  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const arch = Math.pow(Math.sin(u * Math.PI), 1.32);
    const seam = mouth.ySeam[i] * size;
    xs[i] = lerp(xL, xR, u);
    ySeamPx[i] = seam;
    yLowerBotPx[i] = mouth.yLowerBottom[i] * size;
    yUp[i] = seam - 0.17 * open * arch * maxDrop;
    yLo[i] = seam + 0.96 * open * arch * maxDrop;
  }

  const mid = Math.floor(n / 2);
  const openHeight = Math.max(1, yLo[mid] - yUp[mid]);

  // 1. Interior dark-rose recessed mouth cavity + subtle upper teeth + soft lower tongue tint
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(xs[0] + 1, ySeamPx[0]);
  for (let i = 1; i < n; i++) {
    ctx.lineTo(xs[i], yUp[i] - 0.6);
  }
  for (let i = n - 2; i >= 0; i--) {
    ctx.lineTo(xs[i], yLo[i] + 0.6);
  }
  ctx.closePath();
  ctx.clip();

  const cavityGrad = ctx.createLinearGradient(xs[mid], yUp[mid], xs[mid], yLo[mid]);
  cavityGrad.addColorStop(0, "#280d12");
  cavityGrad.addColorStop(0.45, "#4c1a22");
  cavityGrad.addColorStop(1, "#702935");
  ctx.fillStyle = cavityGrad;
  ctx.fillRect(xL - 2, yUp[mid] - 12, mouthW + 4, openHeight + 28);

  if (open > 0.18) {
    const teethAlpha = clamp((open - 0.18) * 1.45, 0, 0.92);
    const teethHeight = Math.min(openHeight * 0.44, 0.0082 * size);
    const tGrad = ctx.createLinearGradient(xs[mid], yUp[mid], xs[mid], yUp[mid] + teethHeight);
    tGrad.addColorStop(0, `rgba(214, 206, 206, ${teethAlpha})`);
    tGrad.addColorStop(0.55, `rgba(247, 245, 243, ${teethAlpha})`);
    tGrad.addColorStop(1, `rgba(235, 229, 228, ${teethAlpha * 0.92})`);
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.ellipse(
      xs[mid],
      yUp[mid] + teethHeight * 0.28,
      mouthW * 0.33,
      Math.max(1.5, teethHeight),
      0,
      0,
      Math.PI
    );
    ctx.fill();
  }

  if (open > 0.40) {
    const tongueAlpha = clamp((open - 0.40) * 1.05, 0, 0.68);
    ctx.fillStyle = `rgba(156, 68, 90, ${tongueAlpha})`;
    ctx.beginPath();
    ctx.ellipse(
      xs[mid],
      yLo[mid] + openHeight * 0.14,
      mouthW * 0.28,
      Math.max(2, openHeight * 0.42),
      0,
      Math.PI,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.restore();

  // 2. Displace sampled vertical slices of her real glossy lips & porcelain chin cushion
  const stripW = mouthW / (n - 1);
  for (let i = 0; i < n - 1; i++) {
    const sx = xs[i];
    const seam = (ySeamPx[i] + ySeamPx[i + 1]) * 0.5;
    const lowerBot = (yLowerBotPx[i] + yLowerBotPx[i + 1]) * 0.5;
    const destUp = (yUp[i] + yUp[i + 1]) * 0.5;
    const destLo = (yLo[i] + yLo[i + 1]) * 0.5;

    // Philtrum + upper lip subtle lift
    const srcUpperH = seam - yPhiltrumTop;
    const dstUpperH = destUp - yPhiltrumTop;
    if (srcUpperH > 1 && dstUpperH > 1) {
      ctx.drawImage(
        srcCanvas,
        sx,
        yPhiltrumTop,
        stripW + 0.9,
        srcUpperH,
        sx - 0.45,
        yPhiltrumTop,
        stripW + 1.5,
        dstUpperH + 0.4
      );
    }

    // Rigid lower lip translation (keeps her exact glossy highlight intact)
    const lipH = Math.max(2, lowerBot - seam);
    const maxSafeLipBottom = yChinAnchor - 3;
    const destLipBot = Math.min(maxSafeLipBottom, destLo + lipH);
    const destLipH = Math.max(1.5, destLipBot - destLo);
    ctx.drawImage(
      srcCanvas,
      sx,
      seam,
      stripW + 0.9,
      lipH,
      sx - 0.45,
      destLo - 0.25,
      stripW + 1.5,
      destLipH + 0.55
    );

    // Smooth porcelain chin compression above the gold chin accent
    const srcChinH = yChinAnchor - lowerBot;
    const dstChinH = yChinAnchor - destLipBot;
    if (srcChinH > 1 && dstChinH > 0.5) {
      ctx.drawImage(
        srcCanvas,
        sx,
        lowerBot,
        stripW + 0.9,
        srcChinH,
        sx - 0.45,
        destLipBot,
        stripW + 1.5,
        dstChinH + 0.5
      );
    }
  }

  // 3. Delicate lip-crease shadows for natural 3D depth
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    if (i === 0) ctx.moveTo(xs[i], yUp[i]);
    else ctx.lineTo(xs[i], yUp[i]);
  }
  ctx.strokeStyle = `rgba(42, 12, 22, ${0.42 * clamp(open * 1.4, 0, 1)})`;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.stroke();

  ctx.beginPath();
  for (let i = 2; i < n - 2; i++) {
    const u = i / (n - 1);
    const arch = Math.pow(Math.sin(u * Math.PI), 1.32);
    const py = yLowerBotPx[i] + 0.96 * open * arch * maxDrop + 2.2;
    if (i === 2) ctx.moveTo(xs[i], py);
    else ctx.lineTo(xs[i], py);
  }
  ctx.strokeStyle = `rgba(92, 76, 70, ${0.20 * open})`;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(hDeg: number, s: number, l: number): [number, number, number] {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (tIn: number) => {
    let t = tIn;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(h + 1 / 3) * 255),
    Math.round(hue2rgb(h) * 255),
    Math.round(hue2rgb(h - 1 / 3) * 255),
  ];
}

/**
 * Chroma-targeted pixel shift limited strictly inside the calibrated irises and lip contour,
 * giving Vexsa warm, natural luminous brown eyes and soft natural pink-nude lips while keeping
 * every highlight, pupil, lash, skin tone, white hair strand, gold accent, dress, and background untouched.
 */
function applyNaturalEyesAndLips(srcCanvas: HTMLCanvasElement, rig: FaceRig): void {
  const ctx = srcCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const size = srcCanvas.width;
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;

  for (const eye of [rig.leftEye, rig.rightEye]) {
    const x0 = Math.max(0, Math.floor((eye.xL + 0.004) * size));
    const x1 = Math.min(size - 1, Math.ceil((eye.xR - 0.004) * size));
    const y0 = Math.max(0, Math.floor((eye.yTop - 0.004) * size));
    const y1 = Math.min(size - 1, Math.ceil((eye.yBottom + 0.004) * size));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const idx = (y * size + x) * 4;
        const r = d[idx];
        const g = d[idx + 1];
        const b = d[idx + 2];
        const [h, s, l] = rgbToHsl(r, g, b);
        if (h >= 175 && h <= 252 && s > 0.14 && l > 0.06 && l < 0.94 && b > r + 10) {
          const satBlend = clamp((s - 0.14) / 0.22, 0, 1);
          // Warm honey-chestnut center transitioning softly to rich espresso-brown rim
          const targetHue = lerp(29, 21, clamp((h - 188) / 50, 0, 1));
          const targetSat = clamp(s * 0.56, 0.24, 0.58);
          const targetLight = clamp(l * 0.58, 0.09, 0.52);
          const [nr, ng, nb] = hslToRgb(targetHue, targetSat, targetLight);
          d[idx] = Math.round(lerp(r, nr, satBlend));
          d[idx + 1] = Math.round(lerp(g, ng, satBlend));
          d[idx + 2] = Math.round(lerp(b, nb, satBlend));
        }
      }
    }
  }

  // Keep the portrait's original glossy rosy-pink lips with a gentle soft nude-pink balance
  const m = rig.mouth;
  const n = m.ySeam.length;
  const mx0 = Math.max(0, Math.floor((m.xL - 0.004) * size));
  const mx1 = Math.min(size - 1, Math.ceil((m.xR + 0.004) * size));
  for (let x = mx0; x <= mx1; x++) {
    const nx = x / size;
    const u = clamp((nx - m.xL) / Math.max(0.001, m.xR - m.xL), 0, 1);
    const fi = u * (n - 1);
    const i0 = Math.floor(fi);
    const i1 = Math.min(n - 1, i0 + 1);
    const frac = fi - i0;
    const yTop = lerp(m.yUpperTop[i0], m.yUpperTop[i1], frac) * size;
    const yBot = lerp(m.yLowerBottom[i0], m.yLowerBottom[i1], frac) * size;
    const padY = 3;
    const my0 = Math.max(0, Math.floor(yTop - padY));
    const my1 = Math.min(size - 1, Math.ceil(yBot + padY));
    const edgeX = clamp(Math.min(u, 1 - u) * 9, 0.2, 1);
    for (let y = my0; y <= my1; y++) {
      const idx = (y * size + x) * 4;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];
      const chromaRG = r - g;
      if (chromaRG <= 14) continue;
      const [h, s, l] = rgbToHsl(r, g, b);
      const isPinkRed = h >= 320 || h <= 24;
      if (!isPinkRed || s < 0.16 || l > 0.88) continue;
      const distTop = y < yTop ? clamp(1 - (yTop - y) / padY, 0, 1) : 1;
      const distBot = y > yBot ? clamp(1 - (y - yBot) / padY, 0, 1) : 1;
      const chromaBlend = clamp((chromaRG - 14) / 28, 0, 1);
      const blend = distTop * distBot * chromaBlend * edgeX * 0.34;
      if (blend <= 0.01) continue;
      const [nr, ng, nb] = hslToRgb(354, clamp(s * 0.84, 0.14, 0.56), clamp(l * 1.03, 0.2, 0.86));
      d[idx] = Math.round(lerp(r, nr, blend));
      d[idx + 1] = Math.round(lerp(g, ng, blend));
      d[idx + 2] = Math.round(lerp(b, nb, blend));
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function getActionLabel(
  language: Language,
  isSpeaking: boolean,
  speechBlocked: boolean
): string {
  if (isSpeaking) {
    const stopMap: Partial<Record<Language, string>> = {
      ar: "إيقاف الصوت",
      fr: "Arrêter",
      es: "Detener",
      de: "Stoppen",
    };
    return stopMap[language] ?? "Stop";
  }
  if (speechBlocked) {
    const tapMap: Partial<Record<Language, string>> = {
      ar: "اضغط لتشغيل صوت فيكسا",
      fr: "Appuyer pour écouter",
      es: "Toca para escuchar",
      de: "Tippen zum Anhören",
    };
    return tapMap[language] ?? "Tap to play voice";
  }
  const replayMap: Partial<Record<Language, string>> = {
    ar: "إعادة السماع",
    fr: "Réécouter",
    es: "Repetir",
    de: "Nochmal anhören",
  };
  return replayMap[language] ?? "Replay";
}

function getFaceAriaLabel(
  language: Language,
  isSpeaking: boolean,
  isThinking: boolean,
  hasReply: boolean
): string {
  if (isSpeaking) return getActionLabel(language, true, false);
  if (isThinking) return language === "ar" ? "فيكسا تفكر" : "Vexsa is thinking";
  if (hasReply) return getActionLabel(language, false, false);
  return "Vexsa";
}

export const VexsaRobotFace: React.FC<VexsaRobotFaceProps> = React.memo(
  ({
    isSpeaking,
    isThinking,
    hasReply,
    speechBlocked,
    language,
    onPressFace,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const targetMouthRef = useRef(0);
    const isSpeakingRef = useRef(isSpeaking);
    const [avatarReady, setAvatarReady] = useState(() => Boolean(cachedAvatarBase));

    useEffect(() => {
      isSpeakingRef.current = isSpeaking;
    }, [isSpeaking]);

    useEffect(() => {
      return subscribeRobotMouthLevel((level) => {
        targetMouthRef.current = level;
      });
    }, []);

    useEffect(() => {
      let disposed = false;
      let rafId = 0;

      const startLoopWithBase = (base: { srcCanvas: HTMLCanvasElement; rig: FaceRig | null }) => {
        if (disposed) return;
        const { srcCanvas, rig } = base;
        const outCanvas = canvasRef.current;
        const outCtx = outCanvas?.getContext("2d", { alpha: false }) ?? null;
        if (outCtx) {
          outCtx.imageSmoothingEnabled = true;
          outCtx.imageSmoothingQuality = "high";
        }

        const reducedMotionQuery =
          typeof window !== "undefined" && typeof window.matchMedia === "function"
            ? window.matchMedia("(prefers-reduced-motion: reduce)")
            : null;

        const startTime = performance.now();
        let lastFrameTime = startTime - TARGET_FRAME_MS;
        let smoothedMouth = 0;
        let lastDrawnBlink = -1;
        let lastDrawnMouth = -1;

        const paintIfChanged = (blinkVal: number, mouthVal: number) => {
          if (!outCtx) return;
          const qBlink = blinkVal <= 0.01 ? 0 : Math.round(blinkVal * 25) / 25;
          const qMouth = mouthVal <= 0.015 ? 0 : Math.round(mouthVal * 40) / 40;
          if (qBlink === lastDrawnBlink && qMouth === lastDrawnMouth) return;
          lastDrawnBlink = qBlink;
          lastDrawnMouth = qMouth;

          // Overwrite the locked opaque portrait directly (no clearRect, no translate/rotate/scale)
          outCtx.drawImage(srcCanvas, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
          if (rig) {
            if (qBlink > 0) {
              drawBlinkingEye(outCtx, srcCanvas, rig.leftEye, qBlink, CANVAS_SIZE);
              drawBlinkingEye(outCtx, srcCanvas, rig.rightEye, qBlink, CANVAS_SIZE);
            }
            if (qMouth > 0) {
              drawTalkingMouth(outCtx, srcCanvas, rig.mouth, qMouth, CANVAS_SIZE);
            }
          }
        };

        // Paint locked base frame synchronously before revealing canvas so there is zero flash
        paintIfChanged(0, 0);
        setAvatarReady(true);

        const renderFrame = (now: number) => {
          if (disposed) return;
          rafId = window.requestAnimationFrame(renderFrame);

          if (now - lastFrameTime < TARGET_FRAME_MS) {
            return;
          }
          lastFrameTime = now - ((now - lastFrameTime) % TARGET_FRAME_MS);

          const elapsedMs = now - startTime;
          const reduced = Boolean(reducedMotionQuery?.matches);
          const speaking = isSpeakingRef.current;

          const rawTarget = speaking ? targetMouthRef.current : 0;
          const smoothing = rawTarget > smoothedMouth ? 0.42 : 0.28;
          smoothedMouth += (rawTarget - smoothedMouth) * smoothing;
          if (!speaking && smoothedMouth < 0.015) smoothedMouth = 0;

          const blink = reduced ? 0 : computeBlinkProgress(elapsedMs);
          paintIfChanged(blink, smoothedMouth);
        };

        rafId = window.requestAnimationFrame(renderFrame);
      };

      if (cachedAvatarBase) {
        startLoopWithBase(cachedAvatarBase);
      } else {
        const img = new Image();
        img.decoding = "async";
        img.src = VEXSA_AVATAR_SRC;

        img.onload = () => {
          if (disposed) return;
          const srcCanvas = document.createElement("canvas");
          srcCanvas.width = CANVAS_SIZE;
          srcCanvas.height = CANVAS_SIZE;
          const srcCtx = srcCanvas.getContext("2d", { alpha: false });
          if (!srcCtx) return;
          srcCtx.imageSmoothingEnabled = true;
          srcCtx.imageSmoothingQuality = "high";
          srcCtx.drawImage(img, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

          let rig: FaceRig | null = null;
          try {
            rig = calibrateFaceRig(img);
            if (rig) {
              applyNaturalEyesAndLips(srcCanvas, rig);
            }
          } catch {
            rig = null;
          }

          cachedAvatarBase = { srcCanvas, rig };
          startLoopWithBase(cachedAvatarBase);
        };
      }

      return () => {
        disposed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
      };
    }, []);

    const canInteract = isSpeaking || hasReply;
    const actionLabel = getActionLabel(language, isSpeaking, speechBlocked);
    const faceAriaLabel = getFaceAriaLabel(
      language,
      isSpeaking,
      isThinking,
      hasReply
    );

    return (
      <section
        aria-label="Vexsa avatar"
        className="w-surface relative shrink-0 grow-0 w-full h-[290px] min-h-[290px] max-h-[290px] sm:h-[330px] sm:min-h-[330px] sm:max-h-[330px] md:h-[360px] md:min-h-[360px] md:max-h-[360px] p-0 m-0 overflow-hidden border-b w-divider [contain:layout_paint_size]"
      >
        <button
          type="button"
          onClick={canInteract ? onPressFace : undefined}
          disabled={!canInteract}
          aria-label={faceAriaLabel}
          className={`relative block w-full h-full p-0 m-0 border-0 overflow-hidden bg-[#cfc5b9] select-none touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#a67c52] ${
            canInteract ? "cursor-pointer" : "cursor-default"
          }`}
        >
          {/* Bright seamless room extension visible only on wider tablet/desktop viewports */}
          <img
            src={VEXSA_AVATAR_SRC}
            alt=""
            aria-hidden="true"
            className="hidden sm:block absolute inset-0 w-full h-full object-cover object-center scale-115 blur-xl pointer-events-none select-none"
          />

          {/* Instant fallback frame before canvas initializes — 100% fixed full-width cover */}
          {!avatarReady && (
            <img
              src={VEXSA_AVATAR_SRC}
              alt="Vexsa"
              className="relative z-10 block w-full h-full object-cover object-[50%_40%] sm:w-auto sm:h-full sm:aspect-square sm:mx-auto sm:object-cover vexsa-avatar-edge-mask pointer-events-none select-none"
            />
          )}

          {/* GPU-locked 30fps static-frame canvas (only eyes and lips update; zero zoom/shake/flicker) */}
          <canvas
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            className={`relative z-10 block w-full h-full object-cover object-[50%_40%] sm:w-auto sm:h-full sm:aspect-square sm:mx-auto sm:object-cover vexsa-avatar-edge-mask transform-gpu pointer-events-none select-none ${
              avatarReady ? "opacity-100" : "opacity-0 absolute inset-0"
            }`}
          />
        </button>

        {/* Overlay controls stay inside the fixed-height frame so speaking never causes layout shift */}
        {speechBlocked && !isSpeaking && hasReply ? (
          <div className="absolute bottom-2.5 inset-x-0 z-20 flex items-center justify-center pointer-events-none">
            <button
              type="button"
              onClick={onPressFace}
              className="pointer-events-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-black/50 hover:bg-black/65 backdrop-blur-sm text-white px-3.5 min-h-[30px] text-xs font-medium cursor-pointer touch-manipulation whitespace-nowrap shadow-sm"
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>{actionLabel}</span>
            </button>
          </div>
        ) : isSpeaking ? (
          <div className="absolute bottom-2.5 inset-x-0 z-20 flex items-center justify-center pointer-events-none">
            <button
              type="button"
              onClick={onPressFace}
              className="pointer-events-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-black/45 hover:bg-black/60 backdrop-blur-sm text-white px-3 min-h-[28px] text-xs font-medium cursor-pointer touch-manipulation whitespace-nowrap shadow-sm"
            >
              <VolumeX className="w-3.5 h-3.5 shrink-0" />
              <span>{actionLabel}</span>
            </button>
          </div>
        ) : null}
      </section>
    );
  }
);
