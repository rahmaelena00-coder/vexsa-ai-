import React, { useEffect, useRef, useState } from "react";
import { AvatarViseme, subscribeAvatarViseme } from "../lib/voiceCall";

export const VEXSA_AVATAR_SRC = "/assets/aistudio/elena_cafe_avatar.jpg";

// Studio portrait framing centered on Vexsa's face with clean headroom and neck clearance
const CROP_X = 0.13;
const CROP_Y = 0.095;
const CROP_SIZE = 0.74;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
}

interface ScratchBuffers {
  portrait: HTMLCanvasElement;
  portraitCtx: CanvasRenderingContext2D;
  jaw: HTMLCanvasElement;
  jawCtx: CanvasRenderingContext2D;
  upperLip: HTMLCanvasElement;
  upperLipCtx: CanvasRenderingContext2D;
  brow: HTMLCanvasElement;
  browCtx: CanvasRenderingContext2D;
  size: number;
}

function ensureScratchBuffers(
  existing: ScratchBuffers | null,
  size: number
): ScratchBuffers | null {
  if (existing && existing.size === size) return existing;

  const portrait = document.createElement("canvas");
  portrait.width = size;
  portrait.height = size;
  const portraitCtx = portrait.getContext("2d");
  if (!portraitCtx) return null;

  const jawW = Math.max(96, Math.ceil((0.26 / CROP_SIZE) * size));
  const jawH = Math.max(56, Math.ceil((0.095 / CROP_SIZE) * size));
  const jaw = document.createElement("canvas");
  jaw.width = jawW;
  jaw.height = jawH;
  const jawCtx = jaw.getContext("2d");
  if (!jawCtx) return null;

  const ulW = Math.max(64, Math.ceil((0.16 / CROP_SIZE) * size));
  const ulH = Math.max(28, Math.ceil((0.042 / CROP_SIZE) * size));
  const upperLip = document.createElement("canvas");
  upperLip.width = ulW;
  upperLip.height = ulH;
  const upperLipCtx = upperLip.getContext("2d");
  if (!upperLipCtx) return null;

  const browW = Math.max(56, Math.ceil((0.16 / CROP_SIZE) * size));
  const browH = Math.max(28, Math.ceil((0.055 / CROP_SIZE) * size));
  const brow = document.createElement("canvas");
  brow.width = browW;
  brow.height = browH;
  const browCtx = brow.getContext("2d");
  if (!browCtx) return null;

  return {
    portrait,
    portraitCtx,
    jaw,
    jawCtx,
    upperLip,
    upperLipCtx,
    brow,
    browCtx,
    size,
  };
}

interface RenderPose {
  open: number;
  spread: number;
  round: number;
  emphasis: number;
  blink: number;
  breathePhase: number;
  headTilt: number;
  headX: number;
  headY: number;
}

function drawHeyGenPortraitStage(
  pCtx: CanvasRenderingContext2D,
  scratch: ScratchBuffers,
  img: HTMLImageElement,
  size: number,
  pose: RenderPose
): void {
  const imgW = img.naturalWidth || 1600;
  const imgH = img.naturalHeight || 1600;

  const sx = CROP_X * imgW;
  const sy = CROP_Y * imgH;
  const sw = CROP_SIZE * imgW;
  const sh = CROP_SIZE * imgH;

  const toX = (nx: number) => ((nx - CROP_X) / CROP_SIZE) * size;
  const toY = (ny: number) => ((ny - CROP_Y) / CROP_SIZE) * size;
  const scaleSize = size / CROP_SIZE;

  pCtx.clearRect(0, 0, size, size);

  // Ultra-calm organic breathing & small graceful head poise (never jittery, zero edge gaps)
  const breatheScale = 1.0085 + 0.002 * (0.5 + 0.5 * Math.sin(pose.breathePhase * 0.9));
  const pivotX = size * 0.5;
  const pivotY = size * 0.58;

  pCtx.save();
  pCtx.translate(pivotX + pose.headX * scaleSize, pivotY + pose.headY * scaleSize);
  pCtx.rotate(pose.headTilt);
  pCtx.scale(breatheScale, breatheScale);
  pCtx.translate(-pivotX, -pivotY);

  // 1. Base untouched high-res portrait (naturally closed soft smile when silent)
  pCtx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);

  // 2. Subtle eyebrow micro-expression during speech emphasis or attentive listening
  const browAmt = clamp01(pose.emphasis);
  if (browAmt > 0.02) {
    const browLiftPx = browAmt * 0.0028 * scaleSize;
    const brows = [
      { leftN: 0.322, topN: 0.388, wN: 0.145, hN: 0.048 },
      { leftN: 0.542, topN: 0.391, wN: 0.148, hN: 0.048 },
    ];
    for (const b of brows) {
      const bw = scratch.brow.width;
      const bh = scratch.brow.height;
      const bCtx = scratch.browCtx;
      bCtx.save();
      bCtx.globalCompositeOperation = "source-over";
      bCtx.clearRect(0, 0, bw, bh);
      bCtx.drawImage(
        img,
        b.leftN * imgW,
        b.topN * imgH,
        b.wN * imgW,
        b.hN * imgH,
        0,
        0,
        bw,
        bh
      );
      bCtx.globalCompositeOperation = "destination-in";
      const bg = bCtx.createRadialGradient(
        bw * 0.5,
        bh * 0.5,
        bw * 0.14,
        bw * 0.5,
        bh * 0.5,
        bw * 0.5
      );
      bg.addColorStop(0, "rgba(0,0,0,0.95)");
      bg.addColorStop(0.6, "rgba(0,0,0,0.72)");
      bg.addColorStop(1, "rgba(0,0,0,0)");
      bCtx.fillStyle = bg;
      bCtx.fillRect(0, 0, bw, bh);
      bCtx.restore();

      pCtx.drawImage(
        scratch.brow,
        toX(b.leftN),
        toY(b.topN) - browLiftPx,
        (b.wN / CROP_SIZE) * size,
        (b.hN / CROP_SIZE) * size
      );
    }
  }

  // 3. Natural, subtle Egyptian Arabic lip articulation (strictly closed soft smile at rest)
  const openAmt = clamp01(pose.open);
  const spreadAmt = openAmt > 0.014 ? clamp01(pose.spread) : 0;
  const roundAmt = openAmt > 0.014 ? clamp01(pose.round) : 0;

  if (openAmt > 0.014) {
    // Keep outer smile corners softly anchored; modulate only the inner lip parting
    const cornerShiftN = spreadAmt * 0.0013 - roundAmt * 0.0017;
    const mouthLeftN = 0.464 - cornerShiftN;
    const mouthRightN = 0.548 + cornerShiftN;
    const mouthCenterXN = 0.506;

    // Restrained natural human mouth opening (approx. half of previous wide jaw drop)
    const jawDropN = openAmt * (0.0095 + roundAmt * 0.0014);
    const jawDropPx = jawDropN * scaleSize;
    const upperLiftN = openAmt * 0.0008 + spreadAmt * 0.0005;
    const cornerLiftN = spreadAmt * 0.0006;

    const seamCenterYN = 0.6515;
    const cornerYN = 0.6465 - cornerLiftN;

    const mxLeft = toX(mouthLeftN);
    const mxRight = toX(mouthRightN);
    const mxCenter = toX(mouthCenterXN);
    const myCorner = toY(cornerYN);
    const myUpperArch = toY(seamCenterYN - upperLiftN);
    const myLowerArch = toY(seamCenterYN + jawDropN * 1.06);

    // 3a. Soft shaded inner oral cavity & gentle upper-teeth hint clipped strictly inside lip arch
    pCtx.save();
    pCtx.beginPath();
    pCtx.moveTo(mxLeft, myCorner);
    pCtx.quadraticCurveTo(mxCenter, myUpperArch, mxRight, myCorner);
    pCtx.quadraticCurveTo(mxCenter, myLowerArch, mxLeft, myCorner);
    pCtx.closePath();
    pCtx.clip();

    const cavityW = Math.max(6, mxRight - mxLeft);
    const cavityH = Math.max(2, myLowerArch - myUpperArch);

    const mouthGrad = pCtx.createRadialGradient(
      mxCenter,
      myUpperArch + cavityH * 0.54,
      1,
      mxCenter,
      myUpperArch + cavityH * 0.5,
      cavityW * 0.56
    );
    mouthGrad.addColorStop(0, "#311318");
    mouthGrad.addColorStop(0.58, "#210a0e");
    mouthGrad.addColorStop(1, "#140507");
    pCtx.fillStyle = mouthGrad;
    pCtx.fillRect(mxLeft - 2, myUpperArch - 2, cavityW + 4, cavityH + 6);

    // Subtle recessed upper teeth glimpse only on mid/open vowels (soft warm ivory, never harsh white)
    if (openAmt > 0.24) {
      const teethAlpha = clamp01((openAmt - 0.24) * 1.35) * 0.62;
      const teethH = Math.min(cavityH * 0.42, 0.0044 * scaleSize);
      const teethW = cavityW * 0.32;

      const teethGrad = pCtx.createLinearGradient(0, myUpperArch, 0, myUpperArch + teethH * 1.3);
      teethGrad.addColorStop(0, `rgba(176, 152, 150, ${teethAlpha * 0.65})`);
      teethGrad.addColorStop(0.42, `rgba(232, 224, 221, ${teethAlpha})`);
      teethGrad.addColorStop(1, `rgba(210, 198, 196, ${teethAlpha * 0.78})`);
      pCtx.fillStyle = teethGrad;

      pCtx.beginPath();
      pCtx.moveTo(mxCenter - teethW, myUpperArch);
      pCtx.quadraticCurveTo(mxCenter, myUpperArch + teethH * 0.16, mxCenter + teethW, myUpperArch);
      pCtx.quadraticCurveTo(
        mxCenter + teethW * 0.84,
        myUpperArch + teethH * 1.15,
        mxCenter,
        myUpperArch + teethH * 1.22
      );
      pCtx.quadraticCurveTo(
        mxCenter - teethW * 0.84,
        myUpperArch + teethH * 1.15,
        mxCenter - teethW,
        myUpperArch
      );
      pCtx.closePath();
      pCtx.fill();

      const sideShade = pCtx.createLinearGradient(mxLeft, 0, mxRight, 0);
      sideShade.addColorStop(0, "rgba(24, 7, 10, 0.85)");
      sideShade.addColorStop(0.26, "rgba(24, 7, 10, 0.14)");
      sideShade.addColorStop(0.5, "rgba(24, 7, 10, 0)");
      sideShade.addColorStop(0.74, "rgba(24, 7, 10, 0.14)");
      sideShade.addColorStop(1, "rgba(24, 7, 10, 0.85)");
      pCtx.fillStyle = sideShade;
      pCtx.fillRect(mxLeft - 2, myUpperArch - 2, cavityW + 4, teethH * 1.9);
    }

    // Natural upper-lip cast shadow inside cavity for soft photorealistic depth
    const upperShadow = pCtx.createLinearGradient(0, myUpperArch, 0, myUpperArch + cavityH * 0.48);
    upperShadow.addColorStop(0, "rgba(20, 5, 8, 0.52)");
    upperShadow.addColorStop(1, "rgba(20, 5, 8, 0)");
    pCtx.fillStyle = upperShadow;
    pCtx.fillRect(mxLeft - 2, myUpperArch - 2, cavityW + 4, cavityH * 0.5);

    pCtx.restore();

    // 3b. Smooth 16-column feathered lower-lip + upper-chin warp (stops cleanly above gold chin accent & neck)
    const jawLeftN = 0.382;
    const jawTopN = 0.648;
    const jawWN = 0.248;
    const jawHN = 0.084;
    const jCanvas = scratch.jaw;
    const jCtx = scratch.jawCtx;
    const jW = jCanvas.width;
    const jH = jCanvas.height;

    jCtx.save();
    jCtx.globalCompositeOperation = "source-over";
    jCtx.clearRect(0, 0, jW, jH);

    const cols = 16;
    const srcColW = (jawWN * imgW) / cols;
    const dstColW = jW / cols;
    const lipCenterColRatio = (mouthCenterXN - jawLeftN) / jawWN;
    // Ultra-subtle horizontal shaping so lips never stretch or deform
    const horizWarp = spreadAmt * 0.009 - roundAmt * 0.013;

    for (let c = 0; c < cols; c++) {
      const colCenterRatio = (c + 0.5) / cols;
      const distNorm = Math.min(1, Math.abs(colCenterRatio - lipCenterColRatio) / 0.46);
      const colBell = 0.5 * (1 + Math.cos(Math.PI * distNorm));

      const colDropPx = jawDropPx * colBell;
      const colH = Math.max(6, jH - colDropPx * 0.45);
      const colShiftX = (colCenterRatio - lipCenterColRatio) * horizWarp * jW * colBell;

      const sxCol = jawLeftN * imgW + c * srcColW;
      const dxCol = c * dstColW + colShiftX;
      jCtx.drawImage(
        img,
        sxCol,
        jawTopN * imgH,
        srcColW + 1.5,
        jawHN * imgH,
        dxCol - 0.75,
        colDropPx,
        dstColW + 1.5,
        colH
      );
    }

    // Feathered elliptical mask preserves cheeks, gold chin detail, and neck seamlessly
    jCtx.globalCompositeOperation = "destination-in";
    const jawMask = jCtx.createRadialGradient(
      jW * 0.5,
      jH * 0.36,
      jW * 0.12,
      jW * 0.5,
      jH * 0.4,
      jW * 0.48
    );
    jawMask.addColorStop(0, "rgba(0,0,0,1)");
    jawMask.addColorStop(0.55, "rgba(0,0,0,0.9)");
    jawMask.addColorStop(0.82, "rgba(0,0,0,0.42)");
    jawMask.addColorStop(1, "rgba(0,0,0,0)");
    jCtx.fillStyle = jawMask;
    jCtx.fillRect(0, 0, jW, jH);
    jCtx.restore();

    pCtx.drawImage(
      jCanvas,
      toX(jawLeftN),
      toY(jawTopN),
      (jawWN / CROP_SIZE) * size,
      (jawHN / CROP_SIZE) * size
    );

    // 3c. Gentle feathered upper-lip lift without wide stretching
    const ulLeftN = 0.43;
    const ulTopN = 0.622;
    const ulWN = 0.152;
    const ulHN = 0.032;
    const ulCanvas = scratch.upperLip;
    const ulCtx = scratch.upperLipCtx;
    const ulW = ulCanvas.width;
    const ulH = ulCanvas.height;

    ulCtx.save();
    ulCtx.globalCompositeOperation = "source-over";
    ulCtx.clearRect(0, 0, ulW, ulH);
    const ulLiftPx = upperLiftN * scaleSize;
    const ulScaleX = 1 + spreadAmt * 0.01 - roundAmt * 0.014;
    const drawUlW = ulW * ulScaleX;
    const drawUlX = (ulW - drawUlW) * 0.5;
    ulCtx.drawImage(
      img,
      ulLeftN * imgW,
      ulTopN * imgH,
      ulWN * imgW,
      ulHN * imgH,
      drawUlX,
      Math.max(0, 1.5 - ulLiftPx),
      drawUlW,
      ulH
    );

    ulCtx.globalCompositeOperation = "destination-in";
    const ulMask = ulCtx.createRadialGradient(
      ulW * 0.5,
      ulH * 0.54,
      ulW * 0.15,
      ulW * 0.5,
      ulH * 0.52,
      ulW * 0.48
    );
    ulMask.addColorStop(0, "rgba(0,0,0,0.95)");
    ulMask.addColorStop(0.65, "rgba(0,0,0,0.68)");
    ulMask.addColorStop(1, "rgba(0,0,0,0)");
    ulCtx.fillStyle = ulMask;
    ulCtx.fillRect(0, 0, ulW, ulH);
    ulCtx.restore();

    pCtx.drawImage(
      ulCanvas,
      toX(ulLeftN),
      toY(ulTopN) - ulLiftPx * 0.5,
      (ulWN / CROP_SIZE) * size,
      (ulHN / CROP_SIZE) * size
    );
  }

  // 4. Calm, soft natural blinking using authentic eyelid skin
  const blinkAmt = clamp01(pose.blink);
  if (blinkAmt > 0.01) {
    const eyes = [
      {
        cxN: 0.402,
        topN: 0.451,
        bottomN: 0.526,
        leftN: 0.337,
        rightN: 0.458,
        skinSrcY: 0.431,
        skinSrcH: 0.017,
        lidTilt: 0.004,
      },
      {
        cxN: 0.608,
        topN: 0.456,
        bottomN: 0.528,
        leftN: 0.56,
        rightN: 0.662,
        skinSrcY: 0.438,
        skinSrcH: 0.017,
        lidTilt: -0.003,
      },
    ];

    for (const eye of eyes) {
      const leftX = toX(eye.leftN);
      const rightX = toX(eye.rightN);
      const centerX = toX(eye.cxN);
      const topY = toY(eye.topN);
      const bottomY = toY(eye.bottomN);
      const midY = (topY + bottomY) * 0.5 + eye.lidTilt * scaleSize;

      const lidEdgeY = topY + blinkAmt * (bottomY - topY) * 0.87;
      const lowerEdgeY = bottomY - blinkAmt * (bottomY - topY) * 0.13;
      const currentArchY =
        blinkAmt < 0.72
          ? lidEdgeY - (1 - blinkAmt) * 0.005 * scaleSize
          : lidEdgeY + (blinkAmt - 0.72) * 0.008 * scaleSize;

      pCtx.save();
      pCtx.beginPath();
      pCtx.moveTo(leftX, midY);
      pCtx.quadraticCurveTo(centerX, topY - 0.008 * scaleSize, rightX, midY);
      pCtx.quadraticCurveTo(centerX, bottomY + 0.006 * scaleSize, leftX, midY);
      pCtx.closePath();
      pCtx.clip();

      pCtx.beginPath();
      pCtx.moveTo(leftX - 2, topY - 12);
      pCtx.lineTo(rightX + 2, topY - 12);
      pCtx.lineTo(rightX + 2, midY + blinkAmt * 2);
      pCtx.quadraticCurveTo(centerX, currentArchY, leftX - 2, midY + blinkAmt * 2);
      pCtx.closePath();
      pCtx.clip();

      const lidDrawTop = topY - 0.012 * scaleSize;
      const lidDrawH = Math.max(2, currentArchY - lidDrawTop + 4);
      pCtx.drawImage(
        img,
        eye.leftN * imgW,
        eye.skinSrcY * imgH,
        (eye.rightN - eye.leftN) * imgW,
        eye.skinSrcH * imgH,
        leftX - 2,
        lidDrawTop,
        rightX - leftX + 4,
        lidDrawH
      );

      const lidShade = pCtx.createLinearGradient(0, lidDrawTop, 0, currentArchY + 2);
      lidShade.addColorStop(0, "rgba(210, 186, 178, 0.12)");
      lidShade.addColorStop(0.75, "rgba(182, 152, 146, 0.20)");
      lidShade.addColorStop(1, "rgba(75, 52, 54, 0.28)");
      pCtx.fillStyle = lidShade;
      pCtx.fillRect(leftX - 2, lidDrawTop, rightX - leftX + 4, lidDrawH + 4);
      pCtx.restore();

      pCtx.save();
      pCtx.strokeStyle = "#1b1619";
      pCtx.lineWidth = Math.max(1.8, 0.0048 * scaleSize);
      pCtx.lineCap = "round";
      pCtx.beginPath();
      pCtx.moveTo(leftX, midY + blinkAmt * (lowerEdgeY - midY) * 0.2);
      pCtx.quadraticCurveTo(
        centerX,
        currentArchY,
        rightX,
        midY + blinkAmt * (lowerEdgeY - midY) * 0.2
      );
      pCtx.stroke();
      pCtx.restore();
    }
  }

  pCtx.restore();
}

function drawScene(
  mainCtx: CanvasRenderingContext2D,
  scratch: ScratchBuffers,
  img: HTMLImageElement,
  canvasW: number,
  canvasH: number,
  variant: "banner" | "call",
  pose: RenderPose
): void {
  const imgW = img.naturalWidth || 1600;
  const imgH = img.naturalHeight || 1600;
  const sy = CROP_Y * imgH;
  const sh = CROP_SIZE * imgH;

  mainCtx.clearRect(0, 0, canvasW, canvasH);

  drawHeyGenPortraitStage(scratch.portraitCtx, scratch, img, scratch.size, pose);

  if (variant === "call") {
    const drawSize = Math.max(canvasW, canvasH);
    const drawX = (canvasW - drawSize) * 0.5;
    const drawY = (canvasH - drawSize) * 0.5;
    mainCtx.drawImage(
      scratch.portrait,
      0,
      0,
      scratch.size,
      scratch.size,
      drawX,
      drawY,
      drawSize,
      drawSize
    );
    return;
  }

  const portraitSize = Math.max(canvasH, Math.min(canvasW, canvasH * 1.15));
  const portraitX = (canvasW - portraitSize) * 0.5;
  const portraitY = (canvasH - portraitSize) * 0.5;

  if (canvasW > portraitSize) {
    const overlap = Math.max(16, portraitSize * 0.16);
    const leftDestW = Math.max(1, portraitX + overlap);
    const rightDestX = Math.max(0, portraitX + portraitSize - overlap);
    const rightDestW = Math.max(1, canvasW - rightDestX);

    mainCtx.drawImage(img, 0, sy, imgW * 0.24, sh, 0, portraitY, leftDestW, portraitSize);
    mainCtx.drawImage(
      img,
      imgW * 0.76,
      sy,
      imgW * 0.24,
      sh,
      rightDestX,
      portraitY,
      rightDestW,
      portraitSize
    );

    scratch.portraitCtx.save();
    scratch.portraitCtx.globalCompositeOperation = "destination-in";
    const edgeGrad = scratch.portraitCtx.createLinearGradient(0, 0, scratch.size, 0);
    edgeGrad.addColorStop(0, "rgba(0,0,0,0)");
    edgeGrad.addColorStop(0.08, "rgba(0,0,0,1)");
    edgeGrad.addColorStop(0.92, "rgba(0,0,0,1)");
    edgeGrad.addColorStop(1, "rgba(0,0,0,0)");
    scratch.portraitCtx.fillStyle = edgeGrad;
    scratch.portraitCtx.fillRect(0, 0, scratch.size, scratch.size);
    scratch.portraitCtx.restore();
  }

  mainCtx.drawImage(
    scratch.portrait,
    0,
    0,
    scratch.size,
    scratch.size,
    portraitX,
    portraitY,
    portraitSize,
    portraitSize
  );
}

interface TalkingAvatarCanvasProps {
  variant: "banner" | "call";
  isSpeaking: boolean;
  isThinking?: boolean;
  isMuted?: boolean;
  alt?: string;
}

export const TalkingAvatarCanvas: React.FC<TalkingAvatarCanvasProps> = ({
  variant,
  isSpeaking,
  isThinking = false,
  isMuted = false,
  alt = "Vexsa",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const scratchRef = useRef<ScratchBuffers | null>(null);
  const [imageReady, setImageReady] = useState(false);

  const isSpeakingRef = useRef(isSpeaking);
  isSpeakingRef.current = isSpeaking;
  const isThinkingRef = useRef(isThinking);
  isThinkingRef.current = isThinking;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;

  const targetVisemeRef = useRef<AvatarViseme>({
    open: 0,
    spread: 0,
    round: 0,
    emphasis: 0,
  });
  const currentVisemeRef = useRef<AvatarViseme>({
    open: 0,
    spread: 0,
    round: 0,
    emphasis: 0,
  });
  const headActivityRef = useRef(0);
  const stageSizeRef = useRef<{ w: number; h: number }>(
    variant === "call" ? { w: 224, h: 224 } : { w: 390, h: 256 }
  );
  const ensureLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (!active) return;
      imgRef.current = img;
      setImageReady(true);
    };
    img.src = VEXSA_AVATAR_SRC;
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return subscribeAvatarViseme((viseme) => {
      targetVisemeRef.current = viseme;
      if (viseme.open > 0.012) {
        ensureLoopRef.current?.();
      }
    });
  }, []);

  useEffect(() => {
    ensureLoopRef.current?.();
  }, [isSpeaking, isThinking, isMuted]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const syncSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        stageSizeRef.current = { w: rect.width, h: rect.height };
        ensureLoopRef.current?.();
      }
    };

    syncSize();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(syncSize);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", syncSize);
    return () => window.removeEventListener("resize", syncSize);
  }, []);

  useEffect(() => {
    if (!imageReady) return;
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let blinkTimerId = 0;
    let disposed = false;

    let blinkStartTime = -1;
    const BLINK_CLOSE_MS = 135;
    const BLINK_HOLD_MS = 45;
    const BLINK_OPEN_MS = 175;
    const BLINK_TOTAL_MS = BLINK_CLOSE_MS + BLINK_HOLD_MS + BLINK_OPEN_MS;

    const triggerBlink = () => {
      if (disposed) return;
      if (!reducedMotion) {
        blinkStartTime = performance.now();
        ensureLoopRunning();
      }
      const nextDelay = 3200 + Math.random() * 1400;
      blinkTimerId = window.setTimeout(triggerBlink, nextDelay);
    };

    let lastDrawnSignature = "";
    let lastTs = performance.now();
    let lastIdleDraw = 0;

    const step = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
      const { w, h } = stageSizeRef.current;
      const backingW = Math.max(100, Math.round(w * dpr));
      const backingH = Math.max(100, Math.round(h * dpr));
      if (canvas.width !== backingW || canvas.height !== backingH) {
        canvas.width = backingW;
        canvas.height = backingH;
      }

      const portraitBackingSize =
        variant === "call"
          ? Math.min(540, Math.max(backingW, backingH))
          : Math.min(640, Math.max(backingH, Math.min(backingW, Math.round(backingH * 1.15))));

      const scratch = ensureScratchBuffers(scratchRef.current, portraitBackingSize);
      if (!scratch) return;
      scratchRef.current = scratch;

      let blinkVal = 0;
      if (blinkStartTime >= 0) {
        const elapsed = now - blinkStartTime;
        if (elapsed >= BLINK_TOTAL_MS) {
          blinkStartTime = -1;
          blinkVal = 0;
        } else if (elapsed < BLINK_CLOSE_MS) {
          blinkVal = easeInOutSine(elapsed / BLINK_CLOSE_MS);
        } else if (elapsed < BLINK_CLOSE_MS + BLINK_HOLD_MS) {
          blinkVal = 1;
        } else {
          blinkVal =
            1 - easeInOutSine((elapsed - BLINK_CLOSE_MS - BLINK_HOLD_MS) / BLINK_OPEN_MS);
        }
      }

      const activeAudio = isSpeakingRef.current && !isMutedRef.current;
      const rawTgt = activeAudio
        ? targetVisemeRef.current
        : { open: 0, spread: 0, round: 0, emphasis: isThinkingRef.current ? 0.22 : 0 };

      const smoothProp = (current: number, target: number, attack: number, release: number) => {
        const speed = target > current ? attack : release;
        const alpha = 1 - Math.exp(-dt * speed);
        const next = current + (target - current) * alpha;
        return next < 0.014 && target === 0 ? 0 : next;
      };

      const cur = currentVisemeRef.current;
      // Strict audio gate: mouth closes cleanly when audio is silent or paused
      const clampedOpen = !activeAudio || rawTgt.open < 0.03 ? 0 : Math.min(0.75, rawTgt.open);
      const tgtSpread = clampedOpen === 0 ? 0 : rawTgt.spread;
      const tgtRound = clampedOpen === 0 ? 0 : rawTgt.round;

      const nextOpen = smoothProp(cur.open, clampedOpen, 16.5, 15.5);
      const nextSpread = smoothProp(cur.spread, tgtSpread, 14.0, 14.0);
      const nextRound = smoothProp(cur.round, tgtRound, 14.0, 14.0);
      const nextEmphasis = smoothProp(cur.emphasis, rawTgt.emphasis, 4.2, 3.0);

      currentVisemeRef.current = {
        open: nextOpen,
        spread: nextSpread,
        round: nextRound,
        emphasis: nextEmphasis,
      };

      const targetHeadActivity = activeAudio && nextOpen > 0.02 ? 1 : isThinkingRef.current ? 0.65 : 0.35;
      headActivityRef.current +=
        (targetHeadActivity - headActivityRef.current) * (1 - Math.exp(-dt * 2.4));

      const breathePhase = reducedMotion ? 0 : now * 0.001;
      const motionAmp = reducedMotion ? 0 : headActivityRef.current;
      // Ultra-calm organic head tilt & tiny poise (stays smooth, keeps mouth calm)
      const headTilt =
        motionAmp *
        (0.0044 * Math.sin(breathePhase * 0.58) + 0.0024 * Math.sin(breathePhase * 0.24 + 1.1));
      const headX = motionAmp * (0.0012 * Math.sin(breathePhase * 0.42 + 0.7));
      const headY =
        motionAmp *
        (0.0011 * Math.sin(breathePhase * 0.9) + 0.0007 * Math.sin(breathePhase * 0.32));

      const isActiveAnimation =
        activeAudio ||
        isThinkingRef.current ||
        nextOpen > 0.014 ||
        nextEmphasis > 0.015 ||
        blinkStartTime >= 0;

      // Run idle poise at a gentle 28fps when calm; full 60fps when speaking or blinking
      const shouldDraw = isActiveAnimation || now - lastIdleDraw >= 35 || lastDrawnSignature === "";

      if (shouldDraw) {
        if (!isActiveAnimation) lastIdleDraw = now;
        const sig = `${backingW}x${backingH}|${Math.round(nextOpen * 160)}|${Math.round(
          nextSpread * 80
        )}|${Math.round(nextRound * 80)}|${Math.round(nextEmphasis * 50)}|${Math.round(
          blinkVal * 90
        )}|${Math.round(headTilt * 1600)}|${Math.round(headX * 2000)}|${Math.round(
          headY * 2000
        )}`;

        if (sig !== lastDrawnSignature) {
          lastDrawnSignature = sig;
          drawScene(ctx, scratch, img, backingW, backingH, variant, {
            open: nextOpen,
            spread: nextSpread,
            round: nextRound,
            emphasis: nextEmphasis,
            blink: blinkVal,
            breathePhase,
            headTilt,
            headX,
            headY,
          });
        }
      }

      const pageVisible = typeof document === "undefined" || document.visibilityState === "visible";
      if (!reducedMotion && (isActiveAnimation || pageVisible)) {
        rafId = window.requestAnimationFrame(step);
      } else {
        rafId = 0;
      }
    };

    const ensureLoopRunning = () => {
      if (!disposed && rafId === 0) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(step);
      }
    };
    ensureLoopRef.current = ensureLoopRunning;

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        ensureLoopRunning();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    ensureLoopRunning();
    blinkTimerId = window.setTimeout(triggerBlink, 1800);

    return () => {
      disposed = true;
      ensureLoopRef.current = null;
      document.removeEventListener("visibilitychange", handleVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (blinkTimerId) window.clearTimeout(blinkTimerId);
    };
  }, [imageReady, variant]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative overflow-hidden bg-[#42342c]"
    >
      {!imageReady && (
        <img
          src={VEXSA_AVATAR_SRC}
          alt={alt}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-[50%_24%] select-none pointer-events-none"
        />
      )}
      <canvas
        ref={canvasRef}
        aria-label={alt}
        className={`block w-full h-full select-none pointer-events-none transition-opacity duration-150 ${
          imageReady ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
};
