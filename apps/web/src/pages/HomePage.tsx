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

const HOW_IT_WORKS = [
  {
    num: '01',
    color: 'text-[#d94832]',
    title: 'Add your people',
    body: 'Enter names along with a WhatsApp phone number or email. Include yourself if you are playing too.',
  },
  {
    num: '02',
    color: 'text-[#c98200]',
    title: 'Send private magic links',
    body: 'Tap once per person to send their secret link in WhatsApp or SMS. The message never contains the drawn name.',
  },
  {
    num: '03',
    color: 'text-[#1b4332]',
    title: 'Scratch to unwrap & share wish lists',
    body: 'Everyone scratches off their match card and adds gift ideas—automatically alerting their Secret Santa.',
  },
] as const;

const FAQS = [
  {
    q: 'Do participants need to create an account?',
    a: 'No. Neither you nor your group ever creates an account or password. Your organizer page uses a unique private Admin Code (plus an optional passcode), and each participant gets their own unguessable link.',
  },
  {
    q: 'If I send the WhatsApp links myself, will I see who got whom?',
    a: 'Never. The WhatsApp message only includes that person’s personal link—not the name they drew. Even on your organizer dashboard, matches stay hidden by default and you only see whether someone has opened their link or added a wish list.',
  },
  {
    q: 'How does my Secret Santa find out when I submit my wish list?',
    a: 'When someone opens their match, they can turn on free browser push notifications right on the page (no email or app store needed). If an email address was added and the host configured email, we can also send an email alert—all without revealing who their Santa is.',
  },
  {
    q: 'What if someone drops out or accidentally deletes their link?',
    a: 'If someone lost their link, you can simply tap WhatsApp or Copy Link next to their name again—it stays the same until reset. If you need to add or remove someone after drawing, open the Emergency & Reset Controls to reset the draw and generate fresh links.',
  },
  {
    q: 'How long is our draw stored, and can I self-host GiftLoop?',
    a: 'Every draw automatically expires and deletes itself 90 days after your exchange date so personal details don’t linger forever. GiftLoop is also open-source and runs in a single Docker container or on your own free Cloudflare Workers account.',
  },
] as const;

export function HomePage() {
  const navigate = useNavigate();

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
        err instanceof ApiError
          ? err.message
          : 'Could not create draw. Please try again.',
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
      setResumeError('Paste a valid Admin Code or /manage/... link.');
      return;
    }
    navigate(`/manage/${token}`);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader
        rightSlot={
          <nav className="flex items-center gap-5 text-sm font-medium text-stone-600">
            <a href="#how-it-works" className="hover:text-stone-900 transition-colors">
              How it works
            </a>
            <a href="#faq" className="hover:text-stone-900 transition-colors">
              FAQ
            </a>
          </nav>
        }
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-14">
        {/* Top split: Editorial pitch + Create Draw card immediately */}
        <section className="grid gap-10 lg:grid-cols-12 items-start">
          {/* Left column: Headline + Resume box */}
          <div className="lg:col-span-5 lg:pt-3 space-y-7">
            <div className="space-y-4">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#d94832]">
                Free Secret Santa &amp; Gift Exchange
              </p>

              <h1 className="font-display text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl leading-[1.08]">
                Draw names with friends &amp; family,{' '}
                <span className="relative inline-block">
                  <span className="italic bg-gradient-to-r from-emerald-800 via-rose-600 to-amber-600 bg-clip-text text-transparent">
                    right in WhatsApp.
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
                No logins, no spammy emails, and no peeking. Great for friend groups,
                families, or coworkers—create your draw, share private links on
                WhatsApp, and let wish list alerts do the rest.
              </p>
            </div>

            {/* Compact Resume Existing Draw box */}
            <div className="rounded-2xl border border-stone-900/10 bg-[#f4ede1]/80 p-4 sm:p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <KeyRound className="h-4 w-4 text-[#1b4332]" />
                Already started a draw?
              </div>
              <p className="mt-1 text-xs text-stone-600">
                Paste your private Admin Code or{' '}
                <code className="rounded bg-white/80 px-1 py-0.5 text-[11px] text-stone-700">
                  /manage/...
                </code>{' '}
                link to jump back in.
              </p>
              <form onSubmit={handleResume} className="mt-3 flex gap-2">
                <Input
                  aria-label="Admin Code or Link"
                  placeholder="Paste code or URL..."
                  className="h-10 bg-white"
                  value={resumeInput}
                  onChange={(e) => setResumeInput(e.target.value)}
                />
                <Button type="submit" variant="outline" className="h-10 shrink-0">
                  Open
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
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold text-stone-900">
                  Start a new draw
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fef3c7] px-2.5 py-1 text-[11px] font-bold text-[#92400e]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#d94832]" />
                  Takes 30 seconds
                </span>
              </div>
              <p className="mt-1 text-sm text-stone-500">
                Name your exchange and add participants on the next screen.
              </p>
            </CardHeader>

            <CardContent className="pt-5">
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <Label htmlFor="draw-name">Draw name *</Label>
                  <Input
                    id="draw-name"
                    required
                    maxLength={80}
                    placeholder="e.g., Holiday Gift Exchange 2026"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="draw-budget">Spending budget (optional)</Label>
                    <Input
                      id="draw-budget"
                      maxLength={40}
                      placeholder="e.g., $35 or €30"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="draw-date">Exchange date (optional)</Label>
                    <Input
                      id="draw-date"
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="draw-notes">Group note or rules (optional)</Label>
                  <Textarea
                    id="draw-notes"
                    rows={2}
                    maxLength={1000}
                    placeholder="e.g., Bring wrapped gifts to Grandma's house by 6 PM!"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <div className="rounded-xl border border-stone-200 bg-[#faf6ee] p-3.5">
                  <div className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[#1b4332]" />
                    <Label htmlFor="draw-passcode" className="mb-0">
                      Organizer passcode (optional)
                    </Label>
                  </div>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Extra lock if your admin link is opened on another device. Leave
                    blank for link-only access.
                  </p>
                  <Input
                    id="draw-passcode"
                    type="password"
                    minLength={4}
                    maxLength={64}
                    placeholder="At least 4 characters"
                    className="mt-2 h-10 bg-white"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                  />
                </div>

                {createError && <Alert tone="danger">{createError}</Alert>}

                <Button type="submit" size="lg" className="w-full" disabled={creating}>
                  {creating ? 'Creating draw...' : 'Create Gift Draw'}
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
              How it works
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-stone-900">
              Three quick steps, zero sign-ups.
            </h2>
          </div>

          <div className="mt-8 grid gap-8 sm:grid-cols-3">
            {HOW_IT_WORKS.map((step) => (
              <div key={step.num} className="space-y-2.5">
                <span
                  className={`font-display text-4xl font-bold leading-none ${step.color}`}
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
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#d94832]">
                FAQ
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-stone-900">
                Common questions
              </h2>
              <p className="text-sm leading-relaxed text-stone-600">
                Everything about privacy, WhatsApp links, wish list notifications, and
                running your own copy.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-stone-200/90 rounded-2xl border border-stone-900/10 bg-[#fffdf9] overflow-hidden">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer hover:bg-[#faf6ee]/70 transition-colors"
                    >
                      <span className="font-semibold text-sm sm:text-base text-stone-900">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-stone-500 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#1b4332]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm leading-relaxed text-stone-600">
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
        GiftLoop · Free, account-less gift exchange for friends &amp; family · Draws
        auto-expire 90 days after the exchange date
      </footer>
    </div>
  );
}
