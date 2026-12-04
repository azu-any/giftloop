import { extractAdminToken } from '@onlinedraw/shared';
import { ArrowRight, ChevronDown, KeyRound, Lock } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  BrandHeader,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  Label,
  Textarea,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

const STEP_COLORS = ['text-[#b93824]', 'text-[#a16207]', 'text-[#1b4332]'] as const;

export function HomePage() {
  const navigate = useNavigate();
  const { t } = useI18n();

  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [notes, setNotes] = useState('');
  const [passcode, setPasscode] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [resumeInput, setResumeInput] = useState('');
  const [resumeError, setResumeError] = useState<string | null>(null);

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);

    try {
      const result = await api.createDraw({
        name,
        budget: budget || null,
        eventDate: eventDate || null,
        notes: notes || null,
        passcode: passcode || null,
      });
      navigate(`/manage/${result.adminToken}`);
    } catch (err) {
      setCreateError(
        err instanceof ApiError ? err.message : t.home.createErrorFallback,
      );
    } finally {
      setCreating(false);
    }
  }

  function handleResume(e: FormEvent) {
    e.preventDefault();
    setResumeError(null);
    const token = extractAdminToken(resumeInput);
    if (!token) {
      setResumeError(t.home.resumeError);
      return;
    }
    navigate(`/manage/${token}`);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader
        rightSlot={
          <nav
            aria-label="Primary"
            className="hidden sm:flex items-center gap-5 text-sm font-medium text-stone-700"
          >
            <a
              href="#how-it-works"
              className="rounded-md px-1 py-0.5 hover:text-stone-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
            >
              {t.nav.howItWorks}
            </a>
            <a
              href="#faq"
              className="rounded-md px-1 py-0.5 hover:text-stone-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
            >
              {t.nav.faq}
            </a>
          </nav>
        }
      />

      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-14"
      >
        {/* Top split: Editorial pitch + Create Draw card immediately */}
        <section className="grid gap-10 lg:grid-cols-12 items-start">
          {/* Left column: Headline + Resume box */}
          <div className="lg:col-span-5 lg:pt-3 space-y-7">
            <div className="space-y-4">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b93824]">
                {t.home.eyebrow}
              </p>

              <h1 className="font-display text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl leading-[1.08]">
                {t.home.titleLead}{' '}
                <span className="relative inline-block">
                  <span className="italic bg-gradient-to-r from-emerald-800 via-rose-600 to-amber-600 bg-clip-text text-transparent">
                    {t.home.titleHighlight}
                  </span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 280 14"
                    fill="none"
                    className="absolute -bottom-2 left-0 w-full h-3 text-[#f4c430]"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M3 10.5C68 3.5 196 2 277 9"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p className="pt-1 text-base leading-relaxed text-stone-600">
                {t.home.subtitle}
              </p>
            </div>

            {/* Compact Resume Existing Draw box */}
            <div className="rounded-2xl border border-stone-900/10 bg-[#f4ede1]/80 p-4 sm:p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <KeyRound className="h-4 w-4 text-[#1b4332]" />
                {t.home.resumeTitle}
              </div>
              <p className="mt-1 text-xs text-stone-600">
                {t.home.resumeHintPrefix}{' '}
                <code className="rounded bg-white/80 px-1 py-0.5 text-[11px] text-stone-700">
                  /manage/...
                </code>{' '}
                {t.home.resumeHintSuffix}
              </p>
              <form onSubmit={handleResume} className="mt-3 flex gap-2">
                <Input
                  aria-label={t.home.resumeTitle}
                  placeholder={t.home.resumePlaceholder}
                  className="h-10 bg-white"
                  value={resumeInput}
                  onChange={(e) => setResumeInput(e.target.value)}
                />
                <Button type="submit" variant="outline" className="h-10 shrink-0">
                  {t.home.resumeButton}
                </Button>
              </form>
              {resumeError && (
                <p className="mt-2 text-xs font-medium text-[#c8322b]">{resumeError}</p>
              )}
            </div>
          </div>

          {/* Right column: Tactile Create Draw stationery card */}
          <Card className="lg:col-span-7">
            <CardHeader className="border-b border-dashed border-stone-200 pb-4">
              <h2 className="font-display text-2xl font-bold text-stone-900">
                {t.home.createTitle}
              </h2>
              <p className="mt-1 text-sm text-stone-500">{t.home.createSubtitle}</p>
            </CardHeader>

            <CardContent className="pt-5">
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <Label htmlFor="draw-name">{t.home.drawNameLabel}</Label>
                  <Input
                    id="draw-name"
                    required
                    maxLength={80}
                    placeholder={t.home.drawNamePlaceholder}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="draw-budget">{t.home.budgetLabel}</Label>
                    <Input
                      id="draw-budget"
                      maxLength={40}
                      placeholder={t.home.budgetPlaceholder}
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="draw-date">{t.home.eventDateLabel}</Label>
                    <Input
                      id="draw-date"
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="draw-notes">{t.home.notesLabel}</Label>
                  <Textarea
                    id="draw-notes"
                    rows={2}
                    maxLength={1000}
                    placeholder={t.home.notesPlaceholder}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <div className="rounded-xl border border-stone-200 bg-[#faf6ee] p-3.5">
                  <div className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[#1b4332]" />
                    <Label htmlFor="draw-passcode" className="mb-0">
                      {t.home.passcodeLabel}
                    </Label>
                  </div>
                  <p className="mt-0.5 text-xs text-stone-500">{t.home.passcodeHint}</p>
                  <Input
                    id="draw-passcode"
                    type="password"
                    minLength={4}
                    maxLength={64}
                    placeholder={t.home.passcodePlaceholder}
                    className="mt-2 h-10 bg-white"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                  />
                </div>

                {createError && <Alert tone="danger">{createError}</Alert>}

                <Button type="submit" size="lg" className="w-full" disabled={creating}>
                  {creating ? t.home.creatingButton : t.home.createButton}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>

        {/* Bottom Section 1: Editorial How It Works strip */}
        <section
          id="how-it-works"
          className="mt-20 border-t border-dashed border-stone-300 pt-14 scroll-mt-20"
        >
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#1b4332]">
              {t.home.howEyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-stone-900">
              {t.home.howTitle}
            </h2>
          </div>

          <div className="mt-8 grid gap-8 sm:grid-cols-3">
            {t.home.steps.map((step, idx) => (
              <div key={step.num} className="space-y-2.5">
                <span
                  className={`font-display text-4xl font-bold leading-none ${STEP_COLORS[idx]}`}
                >
                  {step.num}
                </span>
                <h3 className="font-display text-lg font-bold text-stone-900">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-stone-600">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Section 2: Interactive FAQ Accordion */}
        <section
          id="faq"
          className="mt-20 border-t border-dashed border-stone-300 pt-14 scroll-mt-20"
        >
          <div className="grid gap-8 lg:grid-cols-12 items-start">
            <div className="lg:col-span-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b93824]">
                {t.home.faqEyebrow}
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-stone-900">
                {t.home.faqTitle}
              </h2>
              <p className="text-sm leading-relaxed text-stone-600">
                {t.home.faqSubtitle}
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-stone-200/90 rounded-2xl border border-stone-900/10 bg-[#fffdf9] overflow-hidden">
              {t.home.faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${idx}`}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer hover:bg-[#faf6ee]/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1b4332]"
                    >
                      <span className="font-semibold text-sm sm:text-base text-stone-900">
                        {item.q}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 text-stone-600 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#1b4332]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div
                        id={`faq-panel-${idx}`}
                        className="px-5 pb-4 text-sm leading-relaxed text-stone-600"
                      >
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-16 border-t border-stone-900/10 py-6 text-center text-xs text-stone-500">
        {t.home.footer}
      </footer>
    </div>
  );
}
