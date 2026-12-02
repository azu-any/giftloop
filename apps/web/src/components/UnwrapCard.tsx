import { Eye, EyeOff, Gift, Sparkles } from 'lucide-react';
import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from 'react';
import { Button } from './ui';

interface UnwrapCardProps {
  participantName: string;
  matchName: string | null;
  revealing: boolean;
  onReveal: () => Promise<void> | void;
}

const CONFETTI_PIECES = [
  { color: '#fbbf24', tx: '-110px', ty: '-75px', rot: '-160deg', delay: '0ms' },
  { color: '#f43f5e', tx: '-75px', ty: '-105px', rot: '120deg', delay: '40ms' },
  { color: '#34d399', tx: '-35px', ty: '-118px', rot: '-90deg', delay: '70ms' },
  { color: '#fde68a', tx: '0px', ty: '-125px', rot: '180deg', delay: '20ms' },
  { color: '#38bdf8', tx: '40px', ty: '-115px', rot: '-140deg', delay: '60ms' },
  { color: '#fb7185', tx: '82px', ty: '-98px', rot: '150deg', delay: '30ms' },
  { color: '#a78bfa', tx: '118px', ty: '-68px', rot: '-120deg', delay: '80ms' },
  { color: '#f59e0b', tx: '-128px', ty: '-25px', rot: '110deg', delay: '50ms' },
  { color: '#10b981', tx: '128px', ty: '-22px', rot: '-130deg', delay: '90ms' },
  { color: '#f9a8d4', tx: '-90px', ty: '-55px', rot: '200deg', delay: '100ms' },
  { color: '#fcd34d', tx: '92px', ty: '-52px', rot: '-190deg', delay: '65ms' },
  { color: '#6ee7b7', tx: '-18px', ty: '-88px', rot: '145deg', delay: '45ms' },
] as const;

const TWINKLE_STARS = [
  { top: '12%', left: '10%', delay: '0s' },
  { top: '20%', right: '14%', delay: '0.7s' },
  { bottom: '18%', left: '16%', delay: '1.3s' },
  { bottom: '14%', right: '11%', delay: '1.9s' },
  { top: '48%', left: '6%', delay: '0.4s' },
  { top: '54%', right: '7%', delay: '1.5s' },
] as const;

export function UnwrapCard({
  participantName,
  matchName,
  revealing,
  onReveal,
}: UnwrapCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);
  const triggeredRef = useRef(false);
  const strokeCountRef = useRef(0);

  const [justRevealed, setJustRevealed] = useState(false);
  const [hidden, setHidden] = useState(false);

  // Paint metallic champagne-gold & velvet cranberry ribbon foil
  useEffect(() => {
    if (matchName) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 380;
    const height = 176;
    canvas.width = width;
    canvas.height = height;

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(0.38, '#fde68a');
    grad.addColorStop(0.65, '#f59e0b');
    grad.addColorStop(1, '#d97706');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle metallic sheen stripes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 12;
    for (let x = -height; x < width + height; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height, height);
      ctx.stroke();
    }

    // Velvet cranberry cross ribbon
    const ribbonGrad = ctx.createLinearGradient(0, 0, width, height);
    ribbonGrad.addColorStop(0, '#be123c');
    ribbonGrad.addColorStop(0.5, '#e11d48');
    ribbonGrad.addColorStop(1, '#9f1239');
    ctx.fillStyle = ribbonGrad;
    ctx.fillRect(width / 2 - 15, 0, 30, height);
    ctx.fillRect(0, height / 2 - 13, width, 26);

    // Gold ribbon trim lines
    ctx.fillStyle = 'rgba(254, 243, 199, 0.75)';
    ctx.fillRect(width / 2 - 17, 0, 2, height);
    ctx.fillRect(width / 2 + 15, 0, 2, height);
    ctx.fillRect(0, height / 2 - 15, width, 2);
    ctx.fillRect(0, height / 2 + 13, width, 2);

    // Center foil pill label
    ctx.fillStyle = 'rgba(20, 83, 45, 0.92)';
    const pillW = 246;
    const pillH = 38;
    const px = (width - pillW) / 2;
    const py = (height - pillH) / 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 19);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#fffbeb';
    ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✨ Scratch foil to reveal ✨', width / 2, height / 2);

    triggeredRef.current = false;
    strokeCountRef.current = 0;
  }, [matchName]);

  async function triggerReveal() {
    if (triggeredRef.current || revealing || matchName) return;
    triggeredRef.current = true;
    setJustRevealed(true);
    await onReveal();
  }

  function scratchAt(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    strokeCountRef.current += 1;
    if (strokeCountRef.current % 6 === 0) {
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      const step = 16;
      const totalSampled = Math.floor(pixels.length / (4 * step));
      for (let i = 3; i < pixels.length; i += 4 * step) {
        if (pixels[i] === 0) cleared += 1;
      }
      if (totalSampled > 0 && cleared / totalSampled >= 0.26) {
        void triggerReveal();
      }
    }
  }

  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-emerald-400/25 bg-gradient-to-br from-[#062e23] via-[#0c4a39] to-[#134e4a] p-6 sm:p-9 text-center text-white shadow-2xl shadow-emerald-950/25">
      {/* Ambient inner aura glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -left-16 h-56 w-56 rounded-full bg-amber-400/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-14 h-64 w-64 rounded-full bg-rose-500/20 blur-3xl"
      />

      {/* Twinkling stars */}
      {TWINKLE_STARS.map((pos, idx) => (
        <Sparkles
          key={idx}
          aria-hidden="true"
          style={{ ...pos, animationDelay: pos.delay }}
          className="pointer-events-none absolute h-3.5 w-3.5 text-amber-200/70 animate-twinkle"
        />
      ))}

      {!matchName ? (
        <div className="relative z-10">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-3.5 py-1 text-xs font-semibold text-amber-100 backdrop-blur-xs">
            <Gift className="h-3.5 w-3.5 text-amber-300" />
            Hi {participantName}, your secret match is ready!
          </div>

          <div className="relative mx-auto mt-6 w-full max-w-[380px] overflow-hidden rounded-3xl border-2 border-amber-300/70 bg-amber-50 shadow-xl shadow-black/25">
            <div className="flex h-[176px] items-center justify-center bg-gradient-to-br from-amber-50 via-white to-rose-50 text-emerald-950">
              <span className="font-display text-xl font-bold tracking-wide text-emerald-900/60">
                {revealing ? 'Unwrapping...' : 'Who did you get?'}
              </span>
            </div>
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                scratchingRef.current = true;
                scratchAt(e);
              }}
              onPointerMove={(e) => {
                if (!scratchingRef.current) return;
                scratchAt(e);
              }}
              onPointerUp={() => {
                scratchingRef.current = false;
              }}
              onPointerCancel={() => {
                scratchingRef.current = false;
              }}
              className="absolute inset-0 h-full w-full touch-none cursor-pointer"
            />
          </div>

          <div className="mt-6">
            <Button
              variant="secondary"
              size="lg"
              disabled={revealing}
              onClick={() => void triggerReveal()}
              className="w-full sm:w-auto"
            >
              <Sparkles className="h-4 w-4 text-rose-700" />
              {revealing ? 'Unwrapping your gift...' : 'Tap to Unwrap Gift'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="relative z-10">
          {justRevealed && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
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

          <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-200">
            <Sparkles className="h-3 w-3 text-amber-300" />
            You are buying a gift for
          </p>

          <div className="mx-auto mt-5 max-w-md rounded-3xl border border-amber-300/35 bg-white/10 px-6 py-6 backdrop-blur-sm animate-gift-pop">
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
              onClick={() => setHidden((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-white/20 transition-colors cursor-pointer"
            >
              {hidden ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  Show Name
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  Hide Name (Privacy)
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
