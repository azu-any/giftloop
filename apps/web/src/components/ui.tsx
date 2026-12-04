import { Gift, User } from 'lucide-react';
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  LabelHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'whatsapp';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1b4332] text-[#fffdf9] hover:bg-[#143326] active:translate-y-px shadow-[0_3px_0_rgba(12,35,25,0.28)]',
  secondary:
    'bg-[#f4c430] text-[#1f1a17] hover:bg-[#eab308] active:translate-y-px border border-[#d99f00]/40 shadow-[0_3px_0_rgba(161,98,7,0.2)]',
  outline:
    'bg-[#fffdf9] text-stone-800 border border-stone-300 hover:bg-stone-100/70 hover:border-stone-400',
  ghost: 'bg-transparent text-stone-700 hover:bg-stone-900/5',
  danger:
    'bg-[#c8322b] text-white hover:bg-[#a92620] shadow-[0_3px_0_rgba(127,29,29,0.25)]',
  whatsapp:
    'bg-[#1b4332] text-[#fffdf9] hover:bg-[#143326] shadow-[0_3px_0_rgba(12,35,25,0.28)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8.5 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10.5 px-4 text-sm rounded-xl gap-2',
  lg: 'h-12 px-5.5 text-base rounded-xl gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332] focus-visible:ring-offset-2',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  );
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('paper-card rounded-2xl', className)} {...props} />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 sm:p-6 pb-3', className)} {...props} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 sm:p-6 pt-3', className)} {...props} />;
}

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn('block text-xs font-semibold text-stone-700 mb-1.5', className)}
      {...props}
    />
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full h-11 rounded-xl border border-stone-300/90 bg-white px-3.5 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:border-[#1b4332] focus:outline-none focus:ring-3 focus:ring-[#1b4332]/15 disabled:bg-stone-100',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-xl border border-stone-300/90 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:border-[#1b4332] focus:outline-none focus:ring-3 focus:ring-[#1b4332]/15 disabled:bg-stone-100',
        className,
      )}
      {...props}
    />
  );
}

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'festive';

const badgeTones: Record<BadgeTone, string> = {
  neutral: 'bg-stone-100 text-stone-700 border-stone-200',
  success: 'bg-emerald-50 text-[#1b4332] border-emerald-200',
  warning: 'bg-amber-50 text-amber-900 border-amber-200',
  danger: 'bg-rose-50 text-[#b91c1c] border-rose-200',
  festive: 'bg-[#fef3c7] text-[#78350f] border-[#f59e0b]/40',
};

export function Badge({
  tone = 'neutral',
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        badgeTones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function Alert({
  tone = 'neutral',
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { tone?: BadgeTone }) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-xl border px-4 py-3 text-sm leading-relaxed',
        badgeTones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function ParticipantAvatar({
  name: _name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md';
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl border border-[#1b4332]/15 bg-[#f4ede1] text-[#1b4332]',
        size === 'sm' ? 'h-8 w-8' : 'h-10 w-10',
      )}
    >
      <User className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />
    </span>
  );
}

export function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();

  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex items-center rounded-lg border border-stone-300/90 bg-white/90 p-0.5 text-xs font-bold"
    >
      <button
        type="button"
        onClick={() => setLocale('en')}
        aria-pressed={locale === 'en'}
        className={cn(
          'rounded-md px-2 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332] focus-visible:ring-offset-1',
          locale === 'en'
            ? 'bg-[#1b4332] text-[#fffdf9]'
            : 'text-stone-600 hover:text-stone-900',
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLocale('es')}
        aria-pressed={locale === 'es'}
        className={cn(
          'rounded-md px-2 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332] focus-visible:ring-offset-1',
          locale === 'es'
            ? 'bg-[#1b4332] text-[#fffdf9]'
            : 'text-stone-600 hover:text-stone-900',
        )}
      >
        ES
      </button>
    </div>
  );
}

export function BrandHeader({
  subtitle,
  rightSlot,
}: {
  subtitle?: string;
  rightSlot?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[#1b4332] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#f4c430]"
      >
        {t.a11y.skipToContent}
      </a>
      <header className="sticky top-0 z-30 border-b border-stone-900/10 bg-[#faf5ec]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link
            to="/"
            className="group inline-flex items-center gap-2.5 rounded-xl text-stone-900 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332] focus-visible:ring-offset-2"
          >
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1b4332] text-[#f4c430] shadow-[0_2px_0_rgba(12,35,25,0.3)] transition-transform duration-150 group-hover:-rotate-3"
            >
              <Gift className="h-4.5 w-4.5" />
            </span>
            <span className="font-display text-xl font-bold tracking-tight text-stone-900">
              GiftLoop
            </span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-4">
            {rightSlot ? (
              rightSlot
            ) : subtitle ? (
              <span className="hidden sm:inline text-xs font-medium text-stone-600">
                {subtitle}
              </span>
            ) : null}
            <LanguageSwitcher />
          </div>
        </div>
      </header>
    </>
  );
}
