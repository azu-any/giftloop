import { Eye, EyeOff, Gift, Sparkles } from 'lucide-react';
import {
  type CSSProperties,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { formatTemplate, useI18n } from '@/lib/i18n';
import { Button } from './ui';

interface UnwrapCardProps {
  participantName: string;
  matchName: string | null;
  revealing: boolean;
  hidden: boolean;
  onToggleHidden: () => void;
  onReveal: () => Promise<void> | void;
}

const CONFETTI_PIECES = [
  { color: '#fbbf24', tx: '-115px', ty: '-72px', rot: '-160deg', delay: '0ms' },
  { color: '#f43f5e', tx: '-76px', ty: '-104px', rot: '120deg', delay: '40ms' },
  { color: '#34d399', tx: '-34px', ty: '-118px', rot: '-90deg', delay: '70ms' },
  { color: '#fde68a', tx: '0px', ty: '-124px', rot: '180deg', delay: '20ms' },
  { color: '#38bdf8', tx: '38px', ty: '-114px', rot: '-140deg', delay: '60ms' },
  { color: '#fb7185', tx: '82px', ty: '-98px', rot: '150deg', delay: '30ms' },
  { color: '#a78bfa', tx: '116px', ty: '-66px', rot: '-120deg', delay: '80ms' },
  { color: '#f59e0b', tx: '-126px', ty: '-22px', rot: '110deg', delay: '50ms' },
  { color: '#10b981', tx: '126px', ty: '-20px', rot: '-130deg', delay: '90ms' },
  { color: '#f9a8d4', tx: '-88px', ty: '-52px', rot: '200deg', delay: '100ms' },
  { color: '#fcd34d', tx: '90px', ty: '-50px', rot: '-190deg', delay: '65ms' },
  { color: '#6ee7b7', tx: '-16px', ty: '-86px', rot: '145deg', delay: '45ms' },
] as const;

const TWINKLE_STARS = [
  { top: '12%', left: '9%', delay: '0s' },
  { top: '18%', right: '13%', delay: '0.7s' },
  { bottom: '18%', left: '14%', delay: '1.3s' },
  { bottom: '14%', right: '10%', delay: '1.9s' },
] as const;

const REVEAL_THRESHOLD = 0.34;

export function UnwrapCard({
  participantName,
  matchName,
  revealing,
  hidden,
  onToggleHidden,
  onReveal,
}: UnwrapCardProps) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredRef = useRef(false);
  const strokeCountRef = useRef(0);

  // Keeps the scratch stage mounted briefly while the foil smoothly dissolves
  const [showFoilStage, setShowFoilStage] = useState(!matchName);
  const [foilDissolving, setFoilDissolving] = useState(false);
  const [scratchProgress, setScratchProgress] = useState(0);
  const [justRevealed, setJustRevealed] = useState(false);

  // Sync if participant resets or loads an already-revealed match
  useEffect(() => {
    if (!matchName) {
      setShowFoilStage(true);
      setFoilDissolving(false);
      setScratchProgress(0);
      triggeredRef.current = false;
      strokeCountRef.current = 0;
    }
  }, [matchName]);

  // Once matchName arrives during a live reveal, smoothly dissolve foil then settle
  useEffect(() => {
    if (matchName && showFoilStage) {
      setFoilDissolving(true);
      const timer = window.setTimeout(() => {
        setShowFoilStage(false);
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [matchName, showFoilStage]);

  // Paint metallic champagne-gold & velvet cranberry ribbon foil
  useEffect(() => {
    if (!showFoilStage || foilDissolving) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 420;
    const height = 190;
    canvas.width = width;
    canvas.height = height;

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(0.36, '#fde68a');
    grad.addColorStop(0.68, '#f59e0b');
    grad.addColorStop(1, '#d97706');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 12;
    for (let x = -height; x < width + height; x += 38) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height, height);
      ctx.stroke();
    }

    // Velvet ribbon cross
    const ribbonGrad = ctx.createLinearGradient(0, 0, width, height);
    ribbonGrad.addColorStop(0, '#be123c');
    ribbonGrad.addColorStop(0.5, '#e11d48');
    ribbonGrad.addColorStop(1, '#9f1239');
    ctx.fillStyle = ribbonGrad;
    ctx.fillRect(width / 2 - 15, 0, 30, height);
    ctx.fillRect(0, height / 2 - 13, width, 26);

    ctx.fillStyle = 'rgba(254, 243, 199, 0.72)';
    ctx.fillRect(width / 2 - 17, 0, 2, height);
    ctx.fillRect(width / 2 + 15, 0, 2, height);
    ctx.fillRect(0, height / 2 - 15, width, 2);
    ctx.fillRect(0, height / 2 + 13, width, 2);

    ctx.fillStyle = 'rgba(20, 83, 45, 0.92)';
    const pillW = 276;
    const pillH = 40;
    const px = (width - pillW) / 2;
    const py = (height - pillH) / 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 20);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#fffbeb';
    ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.unwrap.scratchCanvasText, width / 2, height / 2);
  }, [showFoilStage, foilDissolving, t.unwrap.scratchCanvasText]);

  async function triggerReveal() {
    if (triggeredRef.current || revealing || matchName) return;
    triggeredRef.current = true;
    setFoilDissolving(true);
    setScratchProgress(100);
    setJustRevealed(true);
    await onReveal();
  }

  function getCanvasCoords(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function scratchTo(point: { x: number; y: number }) {
    const canvas = canvasRef.current;
    if (!canvas || foilDissolving) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 46;
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#000';

    const prev = lastPointRef.current;
    if (prev) {
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 23, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    lastPointRef.current = point;
    strokeCountRef.current += 1;

    if (strokeCountRef.current % 4 === 0) {
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      const step = 16;
      const totalSampled = Math.floor(pixels.length / (4 * step));
      for (let i = 3; i < pixels.length; i += 4 * step) {
        if (pixels[i] === 0) cleared += 1;
      }
      if (totalSampled > 0) {
        const ratio = cleared / totalSampled;
        const pct = Math.min(100, Math.round((ratio / REVEAL_THRESHOLD) * 100));
        setScratchProgress(pct);
        if (ratio >= REVEAL_THRESHOLD) {
          void triggerReveal();
        }
      }
    }
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#1b4332]/20 bg-gradient-to-br from-[#0b2f24] via-[#134232] to-[#1b4332] p-6 sm:p-8 text-center text-white shadow-[0_12px_36px_-14px_rgba(27,67,50,0.45)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -left-16 h-56 w-56 rounded-full bg-amber-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-14 h-64 w-64 rounded-full bg-rose-500/15 blur-3xl"
      />

      {TWINKLE_STARS.map((pos, idx) => (
        <Sparkles
          key={idx}
          aria-hidden="true"
          style={{ ...pos, animationDelay: pos.delay }}
          className="pointer-events-none absolute h-3.5 w-3.5 text-amber-200/65 animate-twinkle"
        />
      ))}

      {justRevealed && matchName && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          {CONFETTI_PIECES.map((piece, i) => (
            <span
              key={i}
              className="absolute h-2.5 w-2.5 rounded-xs animate-confetti"
              style={
                {
                  backgroundColor: piece.color,
                  animationDelay: piece.delay,
                  '--tx': piece.tx,
                  '--ty': piece.ty,
                  '--rot': piece.rot,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}

      {showFoilStage ? (
        <div className="relative z-10">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-3.5 py-1 text-xs font-semibold text-amber-100">
            <Gift className="h-3.5 w-3.5 text-[#f4c430]" />
            {formatTemplate(t.unwrap.readyBadge, { name: participantName })}
          </div>

          <div className="relative mx-auto mt-5 w-full max-w-[420px] overflow-hidden rounded-2xl border-2 border-amber-300/60 bg-[#fffbf2] shadow-xl shadow-black/25">
            {/* Underlying reveal surface that blooms smoothly as the foil dissolves */}
            <div className="flex h-[190px] flex-col items-center justify-center bg-gradient-to-br from-[#fffdf7] via-[#fef6e4] to-[#fde8d8] px-4 text-[#1b4332]">
              {matchName ? (
                <div
                  className={`transition-all duration-700 ease-out ${
                    foilDissolving
                      ? 'opacity-100 scale-100 blur-0'
                      : 'opacity-0 scale-95 blur-xs'
                  }`}
                >
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#b93824]">
                    {t.unwrap.buyingFor}
                  </p>
                  <p className="font-display mt-1.5 text-3xl sm:text-4xl font-extrabold text-[#1b4332]">
                    {matchName}
                  </p>
                </div>
              ) : (
                <span className="font-display text-lg font-bold tracking-wide text-[#1b4332]/55">
                  {revealing
                    ? t.unwrap.unwrapping
                    : scratchProgress > 0
                      ? t.unwrap.keepScratching
                      : t.unwrap.whoDidYouGet}
                </span>
              )}
            </div>

            {/* Smoothly interpolated scratch foil canvas with dissolve transition */}
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              onPointerDown={(e) => {
                if (foilDissolving) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                scratchingRef.current = true;
                lastPointRef.current = null;
                scratchTo(getCanvasCoords(e));
              }}
              onPointerMove={(e) => {
                if (!scratchingRef.current || foilDissolving) return;
                scratchTo(getCanvasCoords(e));
              }}
              onPointerUp={() => {
                scratchingRef.current = false;
                lastPointRef.current = null;
              }}
              onPointerCancel={() => {
                scratchingRef.current = false;
                lastPointRef.current = null;
              }}
              className={`absolute inset-0 h-full w-full touch-none cursor-pointer transition-all duration-700 ease-out ${
                foilDissolving
                  ? 'opacity-0 scale-105 blur-[3px] pointer-events-none'
                  : 'opacity-100 scale-100'
              }`}
            />
          </div>

          {/* Subtle live scratch progress bar */}
          <div className="mx-auto mt-3.5 h-1.5 w-44 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-[#f4c430] transition-all duration-200 ease-out"
              style={{ width: `${scratchProgress}%` }}
            />
          </div>

          <div
            className={`mt-5 transition-opacity duration-500 ${
              foilDissolving ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <Button
              variant="secondary"
              size="lg"
              disabled={revealing || foilDissolving}
              onClick={() => void triggerReveal()}
              className="w-full sm:w-auto"
            >
              <Sparkles className="h-4 w-4 text-[#b91c1c]" />
              {revealing ? t.unwrap.unwrappingButton : t.unwrap.tapToUnwrap}
            </Button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 animate-gift-pop">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-200">
            <Sparkles className="h-3 w-3 text-[#f4c430]" />
            {t.unwrap.buyingFor}
          </p>

          <div className="mx-auto mt-4 max-w-md rounded-2xl border border-amber-300/30 bg-white/10 px-6 py-6 backdrop-blur-xs">
            {hidden ? (
              <p className="font-display text-3xl sm:text-5xl font-bold tracking-widest text-white/35 select-none">
                ••••••••
              </p>
            ) : (
              <p className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-amber-100 via-yellow-200 to-rose-200 bg-clip-text text-transparent">
                {matchName}
              </p>
            )}
          </div>

          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={onToggleHidden}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-white/20 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4c430] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b4332]"
            >
              {hidden ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  {t.unwrap.showName}
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  {t.unwrap.hideName}
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
