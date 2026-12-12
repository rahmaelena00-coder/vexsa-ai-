import React, { useEffect, useRef, useState } from "react";
import { Language } from "../types";
import { Volume2, VolumeX } from "lucide-react";
import { subscribeRobotMouthLevel } from "../lib/voiceCall";

export const VEXSA_AVATAR_SRC = "/assets/aistudio/elena_cafe_avatar.jpg";

interface VexsaRobotFaceProps {
  isSpeaking: boolean;
  isThinking: boolean;
  hasReply: boolean;
  speechBlocked: boolean;
  speechError?: string | null;
  language: Language;
  onPressFace: () => void;
}

// Slightly zoomed portrait framing centered on Vexsa's face with full headroom and chin clearance
const CROP_X = 0.13;
const CROP_Y = 0.10;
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
  lip: HTMLCanvasElement;
  lipCtx: CanvasRenderingContext2D;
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

  const lipW = Math.max(64, Math.ceil((0.18 / CROP_SIZE) * size));
  const lipH = Math.max(48, Math.ceil((0.095 / CROP_SIZE) * size));
  const lip = document.createElement("canvas");
  lip.width = lipW;
  lip.height = lipH;
  const lipCtx = lip.getContext("2d");
  if (!lipCtx) return null;

  return { portrait, portraitCtx, lip, lipCtx, size };
}

function drawPortraitStage(
  pCtx: CanvasRenderingContext2D,
  lipCanvas: HTMLCanvasElement,
  lipCtx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  size: number,
  mouthOpen: number,
  blink: number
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

  // 1. Exact untouched portrait photo
  pCtx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);

  // 2. Soft, smooth lip sync driven directly by voice amplitude (no jitter)
  const openAmt = clamp01(mouthOpen);
  if (openAmt > 0.008) {
    // Small, soft, natural opening like a girl speaking gently
    const jawDropN = openAmt * 0.0175;
    const jawDropPx = jawDropN * scaleSize;

    const mouthLeftN = 0.456;
    const mouthRightN = 0.556;
    const mouthCenterXN = 0.506;
    const seamCenterYN = 0.652;
    const cornerYN = 0.644;

    const mxLeft = toX(mouthLeftN);
    const mxRight = toX(mouthRightN);
    const mxCenter = toX(mouthCenterXN);
    const myCorner = toY(cornerYN);
    const myUpperArch = toY(seamCenterYN - openAmt * 0.0018);
    const myLowerArch = toY(seamCenterYN + jawDropN * 1.12);

    // 2a. Warm natural oral cavity & subtle upper teeth strictly clipped inside lips
    pCtx.save();
    pCtx.beginPath();
    pCtx.moveTo(mxLeft, myCorner);
    pCtx.quadraticCurveTo(mxCenter, myUpperArch, mxRight, myCorner);
    pCtx.quadraticCurveTo(mxCenter, myLowerArch, mxLeft, myCorner);
    pCtx.closePath();
    pCtx.clip();

    const mouthGrad = pCtx.createRadialGradient(
      mxCenter,
      (myUpperArch + myLowerArch) * 0.52,
      1,
      mxCenter,
      (myUpperArch + myLowerArch) * 0.52,
      (mxRight - mxLeft) * 0.55
    );
    mouthGrad.addColorStop(0, "#42151c");
    mouthGrad.addColorStop(0.7, "#280b10");
    mouthGrad.addColorStop(1, "#180508");
    pCtx.fillStyle = mouthGrad;
    pCtx.fillRect(
      mxLeft - 2,
      myUpperArch - 4,
      mxRight - mxLeft + 4,
      myLowerArch - myUpperArch + 8
    );

    if (openAmt > 0.22) {
      const teethAlpha = clamp01((openAmt - 0.22) * 1.4) * 0.82;
      const teethHeight = Math.min(jawDropPx * 0.4, 0.0065 * scaleSize);
      const teethGrad = pCtx.createLinearGradient(0, myUpperArch, 0, myUpperArch + teethHeight);
      teethGrad.addColorStop(0, `rgba(222, 208, 205, ${teethAlpha * 0.72})`);
      teethGrad.addColorStop(0.5, `rgba(248, 243, 241, ${teethAlpha})`);
      teethGrad.addColorStop(1, `rgba(235, 224, 222, ${teethAlpha * 0.82})`);
      pCtx.fillStyle = teethGrad;
      pCtx.beginPath();
      pCtx.ellipse(
        mxCenter,
        myUpperArch + teethHeight * 0.38,
        (mxRight - mxLeft) * 0.3,
        teethHeight,
        0,
        0,
        Math.PI * 2
      );
      pCtx.fill();
    }
    pCtx.restore();

    // 2b. Single feathered lower-lip & chin patch (zero strip seams or trembling)
    const patchLeftN = 0.416;
    const patchTopN = 0.651;
    const patchWN = 0.180;
    const patchHN = 0.088;
    const patchW = lipCanvas.width;
    const patchH = lipCanvas.height;

    lipCtx.save();
    lipCtx.globalCompositeOperation = "source-over";
    lipCtx.clearRect(0, 0, patchW, patchH);
    // Shift top edge down by jawDropPx while keeping bottom edge anchored at chin
    const drawOffsetY = jawDropPx;
    const drawH = Math.max(4, patchH - drawOffsetY * 0.72);
    lipCtx.drawImage(
      img,
      patchLeftN * imgW,
      patchTopN * imgH,
      patchWN * imgW,
      patchHN * imgH,
      0,
      drawOffsetY,
      patchW,
      drawH
    );

    // Smooth elliptical feather mask so skin blends seamlessly into cheeks & chin
    lipCtx.globalCompositeOperation = "destination-in";
    const maskGrad = lipCtx.createRadialGradient(
      patchW * 0.5,
      patchH * 0.46,
      patchW * 0.18,
      patchW * 0.5,
      patchH * 0.48,
      patchW * 0.50
    );
    maskGrad.addColorStop(0, "rgba(0,0,0,1)");
    maskGrad.addColorStop(0.65, "rgba(0,0,0,0.95)");
    maskGrad.addColorStop(1, "rgba(0,0,0,0)");
    lipCtx.fillStyle = maskGrad;
    lipCtx.fillRect(0, 0, patchW, patchH);
    lipCtx.restore();

    pCtx.drawImage(lipCanvas, toX(patchLeftN), toY(patchTopN));

    // Soft natural lip-line contour
    pCtx.save();
    pCtx.strokeStyle = `rgba(98, 28, 34, ${0.34 * openAmt})`;
    pCtx.lineWidth = Math.max(1, 0.0018 * scaleSize);
    pCtx.lineCap = "round";
    pCtx.beginPath();
    pCtx.moveTo(mxLeft, myCorner);
    pCtx.quadraticCurveTo(mxCenter, myUpperArch, mxRight, myCorner);
    pCtx.stroke();
    pCtx.restore();
  }

  // 3. Soft, calm natural blinking (looking directly at camera)
  const blinkAmt = clamp01(blink);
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
        leftN: 0.560,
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
}

function drawFullFrameScene(
  mainCtx: CanvasRenderingContext2D,
  scratch: ScratchBuffers,
  img: HTMLImageElement,
  canvasW: number,
  canvasH: number,
  mouthOpen: number,
  blink: number
): void {
  const imgW = img.naturalWidth || 1600;
  const imgH = img.naturalHeight || 1600;
  const sy = CROP_Y * imgH;
  const sh = CROP_SIZE * imgH;

  mainCtx.clearRect(0, 0, canvasW, canvasH);

  // Portrait square size fills the full height (or width if narrower) so face is zoomed nicely
  const portraitSize = Math.max(canvasH, Math.min(canvasW, canvasH * 1.15));
  const portraitX = (canvasW - portraitSize) * 0.5;
  const portraitY = (canvasH - portraitSize) * 0.5;

  // Fill left & right background wings seamlessly from the real photo background (zero black borders)
  if (canvasW > portraitSize) {
    const overlap = Math.max(16, portraitSize * 0.14);
    const leftDestW = Math.max(1, portraitX + overlap);
    const rightDestX = Math.max(0, portraitX + portraitSize - overlap);
    const rightDestW = Math.max(1, canvasW - rightDestX);

    // Left café curtain & warm lamp bokeh (aligned identically on Y to portrait)
    mainCtx.drawImage(img, 0, sy, imgW * 0.24, sh, 0, portraitY, leftDestW, portraitSize);
    // Right café wall & warm lights (aligned identically on Y to portrait)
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
  }

  // Render animated 1:1 portrait into offscreen buffer
  drawPortraitStage(
    scratch.portraitCtx,
    scratch.lip,
    scratch.lipCtx,
    img,
    scratch.size,
    mouthOpen,
    blink
  );

  // Smoothly feather the outer portrait side edges into the extended background when wider
  if (canvasW > portraitSize) {
    scratch.portraitCtx.save();
    scratch.portraitCtx.globalCompositeOperation = "destination-in";
    const edgeGrad = scratch.portraitCtx.createLinearGradient(0, 0, scratch.size, 0);
    edgeGrad.addColorStop(0, "rgba(0,0,0,0)");
    edgeGrad.addColorStop(0.11, "rgba(0,0,0,1)");
    edgeGrad.addColorStop(0.89, "rgba(0,0,0,1)");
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

export const VexsaRobotFace: React.FC<VexsaRobotFaceProps> = ({
  isSpeaking,
  language,
  onPressFace,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const scratchRef = useRef<ScratchBuffers | null>(null);
  const [imageReady, setImageReady] = useState(false);

  const isSpeakingRef = useRef(isSpeaking);
  isSpeakingRef.current = isSpeaking;

  const targetMouthRef = useRef(0);
  const currentMouthRef = useRef(0);
  const blinkRef = useRef(0);
  const stageSizeRef = useRef<{ w: number; h: number }>({ w: 390, h: 256 });
  const ensureLoopRef = useRef<(() => void) | null>(null);

  // Load the exact avatar photo once into memory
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

  // Subscribe to real-time voice amplitude for synced lip movement
  useEffect(() => {
    return subscribeRobotMouthLevel((level) => {
      targetMouthRef.current = level;
    });
  }, []);

  useEffect(() => {
    ensureLoopRef.current?.();
  }, [isSpeaking]);

  // Track exact container dimensions so full-frame canvas never shows black edges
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

  // Calm, stable animation loop:
  // - Smooth velocity-damped lip movement synced with speech (closed and calm when silent)
  // - Soft, slow natural blinking every 3.5 - 4.5 seconds
  // - Zero head shaking, zero jitter, zero vibrating
  useEffect(() => {
    if (!imageReady) return;
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let blinkTimerId = 0;
    let disposed = false;

    let blinkStartTime = -1;
    const BLINK_CLOSE_MS = 140;
    const BLINK_HOLD_MS = 50;
    const BLINK_OPEN_MS = 180;
    const BLINK_TOTAL_MS = BLINK_CLOSE_MS + BLINK_HOLD_MS + BLINK_OPEN_MS;

    const triggerBlink = () => {
      if (disposed) return;
      blinkStartTime = performance.now();
      ensureLoopRunning();
      const nextDelay = 3500 + Math.random() * 1000;
      blinkTimerId = window.setTimeout(triggerBlink, nextDelay);
    };

    let lastDrawnSignature = "";
    let lastTs = performance.now();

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

      const portraitBackingSize = Math.max(
        backingH,
        Math.min(backingW, Math.round(backingH * 1.15))
      );
      const scratch = ensureScratchBuffers(scratchRef.current, portraitBackingSize);
      if (!scratch) return;
      scratchRef.current = scratch;

      // 1. Soft, slow natural blink curve (0 -> 1 -> 0)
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
      blinkRef.current = blinkVal;

      // 2. Smooth, calm lip-sync with zero trembling — closes smoothly to 0 when silent
      const rawTarget = isSpeakingRef.current ? targetMouthRef.current : 0;
      const clampedTarget = rawTarget < 0.03 ? 0 : Math.min(0.85, rawTarget);
      const cur = currentMouthRef.current;
      const speed = clampedTarget > cur ? 10.5 : 7.5;
      const alpha = 1 - Math.exp(-dt * speed);
      const nextMouth = cur + (clampedTarget - cur) * alpha;
      currentMouthRef.current = nextMouth < 0.008 && clampedTarget === 0 ? 0 : nextMouth;

      const sig = `${backingW}x${backingH}|${Math.round(currentMouthRef.current * 140)}|${Math.round(blinkVal * 90)}`;
      if (sig !== lastDrawnSignature) {
        lastDrawnSignature = sig;
        drawFullFrameScene(
          ctx,
          scratch,
          img,
          backingW,
          backingH,
          currentMouthRef.current,
          blinkVal
        );
      }

      const needsMoreFrames =
        isSpeakingRef.current ||
        currentMouthRef.current > 0.008 ||
        blinkStartTime >= 0;

      if (needsMoreFrames) {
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

    // Draw initial crisp full-frame scene immediately
    ensureLoopRunning();

    // Schedule soft natural blink every 3.5 - 4.5 seconds
    blinkTimerId = window.setTimeout(triggerBlink, 1800);

    return () => {
      disposed = true;
      ensureLoopRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (blinkTimerId) window.clearTimeout(blinkTimerId);
    };
  }, [imageReady]);

  return (
    <section
      aria-label="Vexsa avatar"
      className="block shrink-0 grow-0 w-full h-[240px] sm:h-[260px] min-h-[240px] max-h-[260px] mb-3 p-0 overflow-hidden bg-[#42342c] relative"
    >
      <div
        ref={containerRef}
        className="w-full h-full relative overflow-hidden bg-[#42342c]"
      >
        {!imageReady && (
          <img
            src={VEXSA_AVATAR_SRC}
            alt="Vexsa"
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-[50%_26%] select-none pointer-events-none"
          />
        )}
        <canvas
          ref={canvasRef}
          aria-label="Vexsa animated portrait"
          className={`block w-full h-full select-none pointer-events-none transition-opacity duration-150 ${
            imageReady ? "opacity-100" : "opacity-0"
          }`}
        />

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-auto">
          <div className="bg-white/90 text-[#111111] px-3 py-1.5 rounded-lg shadow-md">
            <span className="text-xs font-bold tracking-wide whitespace-nowrap">
              Vexsa AI
            </span>
          </div>

          <button
            type="button"
            onClick={onPressFace}
            aria-label={isSpeaking ? "Stop voice" : "Play voice"}
            className="flex items-center gap-1.5 bg-white text-black font-extrabold text-xs px-4 py-2 min-h-[40px] sm:min-h-[44px] rounded-full shadow-lg cursor-pointer touch-manipulation whitespace-nowrap shrink-0 active:scale-95 transition-transform"
          >
            {isSpeaking ? (
              <>
                <VolumeX className="w-4 h-4 text-red-600 shrink-0" />
                <span>{language === "ar" ? "إيقاف" : "Stop"}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{language === "ar" ? "استمع للصوت" : "Listen"}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
