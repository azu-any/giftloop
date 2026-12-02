import {
  buildAdminSelfWhatsAppUrl,
  EMERGENCY_REVEAL_PHRASE,
  MIN_PARTICIPANTS,
  RESET_DRAW_PHRASE,
} from '@onlinedraw/shared';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  Gift,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  Pencil,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DangerModal } from '@/components/DangerModal';
import { ShareActions } from '@/components/ShareActions';
import {
  Alert,
  Badge,
  BrandHeader,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  Label,
  ParticipantAvatar,
  Textarea,
} from '@/components/ui';
import { api, ApiError, type ManageDrawResponse } from '@/lib/api';
import { formatTemplate, useI18n } from '@/lib/i18n';
import { formatIsoDate, formatTimestamp } from '@/lib/utils';

export function ManagePage() {
  const { adminToken = '' } = useParams<{ adminToken: string }>();
  const { locale, t } = useI18n();

  const [data, setData] = useState<ManageDrawResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ status: number; message: string } | null>(
    null,
  );

  const [unlockPasscode, setUnlockPasscode] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [pName, setPName] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [addingParticipant, setAddingParticipant] = useState(false);
  const [participantError, setParticipantError] = useState<string | null>(null);

  const [editingDetails, setEditingDetails] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBudget, setEditBudget] = useState('');
  const [editEventDate, setEditEventDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);

  const [runningDraw, setRunningDraw] = useState(false);
  const [actionBanner, setActionBanner] = useState<{
    tone: 'success' | 'danger' | 'warning';
    text: string;
  } | null>(null);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [sendingAllEmails, setSendingAllEmails] = useState(false);

  const [dangerOpen, setDangerOpen] = useState(false);
  const [revealModalOpen, setRevealModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [dangerBusy, setDangerBusy] = useState(false);
  const [dangerError, setDangerError] = useState<string | null>(null);
  const [revealedMatches, setRevealedMatches] = useState<
    Array<{ giverId: string; giverName: string; recipientName: string }> | null
  >(null);

  const loadDraw = useCallback(async () => {
    if (!adminToken) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.getManageDraw(adminToken);
      setData(res);
      if (!res.locked) {
        setEditName(res.draw.name);
        setEditBudget(res.draw.budget ?? '');
        setEditEventDate(res.draw.eventDate ?? '');
        setEditNotes(res.draw.notes ?? '');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setLoadError({ status: err.status, message: err.message });
      } else {
        setLoadError({ status: 500, message: 'Failed to load draw.' });
      }
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void loadDraw();
  }, [loadDraw]);

  async function handleUnlock(e: FormEvent) {
    e.preventDefault();
    setUnlockError(null);
    setUnlockBusy(true);
    try {
      await api.unlockDraw(adminToken, unlockPasscode);
      setUnlockPasscode('');
      await loadDraw();
    } catch (err) {
      setUnlockError(
        err instanceof ApiError ? err.message : t.manage.wrongPasscode,
      );
    } finally {
      setUnlockBusy(false);
    }
  }

  async function handleAddParticipant(e: FormEvent) {
    e.preventDefault();
    setParticipantError(null);
    setAddingParticipant(true);
    try {
      const { participant } = await api.addParticipant(adminToken, {
        name: pName,
        phone: pPhone || null,
        email: pEmail || null,
      });
      setData((prev) =>
        prev && !prev.locked
          ? { ...prev, participants: [...prev.participants, participant] }
          : prev,
      );
      setPName('');
      setPPhone('');
      setPEmail('');
    } catch (err) {
      setParticipantError(
        err instanceof ApiError ? err.message : 'Could not add participant.',
      );
    } finally {
      setAddingParticipant(false);
    }
  }

  async function handleDeleteParticipant(participantId: string) {
    setActionBanner(null);
    try {
      await api.deleteParticipant(adminToken, participantId);
      setData((prev) =>
        prev && !prev.locked
          ? {
              ...prev,
              participants: prev.participants.filter((p) => p.id !== participantId),
            }
          : prev,
      );
    } catch (err) {
      setActionBanner({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Failed to remove participant.',
      });
    }
  }

  async function handleSaveDetails(e: FormEvent) {
    e.preventDefault();
    setSavingDetails(true);
    setActionBanner(null);
    try {
      const { draw } = await api.updateDraw(adminToken, {
        name: editName,
        budget: editBudget || null,
        eventDate: editEventDate || null,
        notes: editNotes || null,
      });
      setData((prev) => (prev && !prev.locked ? { ...prev, draw } : prev));
      setEditingDetails(false);
      setActionBanner({ tone: 'success', text: t.manage.detailsUpdated });
    } catch (err) {
      setActionBanner({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Could not save details.',
      });
    } finally {
      setSavingDetails(false);
    }
  }

  async function handleRunDraw() {
    setRunningDraw(true);
    setActionBanner(null);
    try {
      await api.runDraw(adminToken);
      await loadDraw();
      setActionBanner({
        tone: 'success',
        text: t.manage.drawnSuccess,
      });
    } catch (err) {
      setActionBanner({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Could not run draw.',
      });
    } finally {
      setRunningDraw(false);
    }
  }

  async function handleSendEmail(participantId?: string) {
    setActionBanner(null);
    if (participantId) {
      setSendingEmailId(participantId);
    } else {
      setSendingAllEmails(true);
    }
    try {
      const result = await api.sendInviteEmails(adminToken, participantId);
      const text =
        formatTemplate(t.manage.emailsResult, { sent: result.sent }) +
        (result.skipped
          ? formatTemplate(t.manage.emailsSkipped, { skipped: result.skipped })
          : '') +
        (result.failed
          ? formatTemplate(t.manage.emailsFailed, { failed: result.failed })
          : '') +
        '.';
      setActionBanner({
        tone: result.failed > 0 ? 'warning' : 'success',
        text,
      });
    } catch (err) {
      setActionBanner({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Could not send email.',
      });
    } finally {
      setSendingEmailId(null);
      setSendingAllEmails(false);
    }
  }

  async function handleEmergencyReveal(phrase: string) {
    setDangerBusy(true);
    setDangerError(null);
    try {
      const res = await api.emergencyReveal(adminToken, phrase);
      setRevealedMatches(res.matches);
      setData((prev) =>
        prev && !prev.locked
          ? {
              ...prev,
              draw: {
                ...prev.draw,
                emergencyRevealedAt: res.emergencyRevealedAt,
              },
            }
          : prev,
      );
      setRevealModalOpen(false);
    } catch (err) {
      setDangerError(
        err instanceof ApiError ? err.message : 'Could not reveal matches.',
      );
    } finally {
      setDangerBusy(false);
    }
  }

  async function handleResetDraw(phrase: string) {
    setDangerBusy(true);
    setDangerError(null);
    try {
      await api.resetDraw(adminToken, phrase);
      setRevealedMatches(null);
      setResetModalOpen(false);
      await loadDraw();
      setActionBanner({
        tone: 'warning',
        text: t.manage.resetSuccess,
      });
    } catch (err) {
      setDangerError(
        err instanceof ApiError ? err.message : 'Could not reset draw.',
      );
    } finally {
      setDangerBusy(false);
    }
  }

  const adminUrl = `${window.location.origin}/manage/${adminToken}`;

  async function copyText(text: string, which: 'link' | 'code') {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'link') {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      }
    } catch {
      window.prompt(t.manage.copyValuePrompt, text);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <BrandHeader subtitle={t.nav.organizerDashboard} />
        <main className="mx-auto max-w-3xl w-full px-4 py-16 text-center text-stone-500">
          {t.manage.loading}
        </main>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex flex-col">
        <BrandHeader subtitle={t.nav.organizerDashboard} />
        <main className="mx-auto max-w-lg w-full px-4 py-16">
          <Card>
            <CardContent className="pt-6 text-center space-y-4">
              <h1 className="font-display text-2xl font-bold text-stone-900">
                {loadError.status === 410
                  ? t.manage.expiredTitle
                  : t.manage.notFoundTitle}
              </h1>
              <p className="text-sm text-stone-600">{loadError.message}</p>
              <Link
                to="/"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-[#1b4332] px-5 text-sm font-semibold text-white hover:bg-[#143326]"
              >
                {t.manage.createNewLink}
              </Link>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  if (!data) return null;

  if (data.locked) {
    return (
      <div className="min-h-screen flex flex-col">
        <BrandHeader subtitle={t.nav.organizerDashboard} />
        <main className="mx-auto max-w-md w-full px-4 py-16">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1b4332] text-[#f4c430]">
                  <Lock className="h-5 w-5" />
                </span>
                <div>
                  <h1 className="font-display text-xl font-bold text-stone-900">
                    {data.draw.name}
                  </h1>
                  <p className="text-xs text-stone-500">
                    {t.manage.passcodeSubtitle}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUnlock} className="space-y-4">
                <div>
                  <Label htmlFor="unlock-passcode">{t.manage.passcodeLabel}</Label>
                  <Input
                    id="unlock-passcode"
                    type="password"
                    required
                    autoFocus
                    placeholder={t.manage.passcodePlaceholder}
                    value={unlockPasscode}
                    onChange={(e) => setUnlockPasscode(e.target.value)}
                  />
                </div>
                {unlockError && <Alert tone="danger">{unlockError}</Alert>}
                <Button type="submit" size="lg" className="w-full" disabled={unlockBusy}>
                  {unlockBusy ? t.manage.unlockingButton : t.manage.unlockButton}
                </Button>
              </form>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const { draw, participants, capabilities } = data;
  const isDraft = draw.status === 'draft';
  const remainingNeeded = Math.max(0, MIN_PARTICIPANTS - participants.length);
  const anyParticipantHasEmail = participants.some((p) => Boolean(p.email));
  const openedCount = participants.filter((p) => p.viewedAt !== null).length;
  const wishlistCount = participants.filter((p) => p.wishlistUpdatedAt !== null).length;
  const openedPct = participants.length
    ? Math.round((openedCount / participants.length) * 100)
    : 0;
  const wishlistPct = participants.length
    ? Math.round((wishlistCount / participants.length) * 100)
    : 0;

  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader subtitle={t.nav.organizerDashboard} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-10 space-y-6">
        {/* Champagne-Gold Admin Key Banner */}
        <div className="rounded-2xl border border-amber-300/80 bg-[#fef6df] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f4c430] text-[#1f1a17]">
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold text-amber-950">
                  {t.manage.saveBannerTitle}
                </p>
                <p className="mt-0.5 text-xs text-amber-900/80">
                  {t.manage.saveBannerHint}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyText(adminUrl, 'link')}
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    {t.manage.copiedLink}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {t.manage.copyLink}
                  </>
                )}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyText(adminToken, 'code')}
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    {t.manage.copiedCode}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {t.manage.copyCode}
                  </>
                )}
              </Button>
              <a
                href={buildAdminSelfWhatsAppUrl({
                  drawName: draw.name,
                  adminUrl,
                  adminToken,
                  locale,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[#1c9c4a] px-3 text-xs font-semibold text-white hover:bg-[#16823d]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {t.manage.saveToWhatsApp}
              </a>
            </div>
          </div>
        </div>

        {/* Audit Banner if Emergency Reveal was ever used */}
        {draw.emergencyRevealedAt && (
          <Alert tone="danger" className="flex items-center gap-2.5">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              <strong>{t.manage.auditPrefix}</strong> {t.manage.auditBody}{' '}
              {formatTimestamp(draw.emergencyRevealedAt, locale)}.
            </span>
          </Alert>
        )}

        {actionBanner && <Alert tone={actionBanner.tone}>{actionBanner.text}</Alert>}

        {/* Draw Header Card */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
                  {draw.name}
                </h1>
                <Badge tone={isDraft ? 'warning' : 'success'}>
                  <Sparkles className="h-3 w-3" />
                  {isDraft ? t.manage.statusDraft : t.manage.statusDrawn}
                </Badge>
                {draw.hasPasscode && (
                  <Badge tone="festive">
                    <Lock className="h-3 w-3" />
                    {t.manage.passcodeLocked}
                  </Badge>
                )}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-stone-600">
                {draw.budget && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200/80 px-2.5 py-1">
                    <Wallet className="h-3.5 w-3.5 text-amber-700" />
                    {t.manage.budgetPrefix}{' '}
                    <strong className="text-stone-900">{draw.budget}</strong>
                  </span>
                )}
                {draw.eventDate && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-1">
                    <Calendar className="h-3.5 w-3.5 text-emerald-700" />
                    {t.manage.exchangePrefix}{' '}
                    <strong className="text-stone-900">
                      {formatIsoDate(draw.eventDate, locale)}
                    </strong>
                  </span>
                )}
                <span className="inline-flex items-center text-stone-400 px-1">
                  {t.manage.expiresPrefix} {formatTimestamp(draw.expiresAt, locale)}
                </span>
              </div>
              {draw.notes && !editingDetails && (
                <p className="mt-3.5 rounded-xl bg-[#faf6ee] px-4 py-3 text-sm text-stone-700 border border-stone-200/80">
                  {draw.notes}
                </p>
              )}
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditingDetails((v) => !v)}
            >
              <Pencil className="h-3.5 w-3.5" />
              {editingDetails ? t.manage.cancel : t.manage.editDetails}
            </Button>
          </CardHeader>

          {editingDetails && (
            <CardContent className="border-t border-dashed border-stone-200 pt-4">
              <form onSubmit={handleSaveDetails} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <Label htmlFor="edit-name">{t.home.drawNameLabel}</Label>
                    <Input
                      id="edit-name"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="edit-budget">{t.home.budgetLabel}</Label>
                    <Input
                      id="edit-budget"
                      value={editBudget}
                      onChange={(e) => setEditBudget(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="edit-date">{t.home.eventDateLabel}</Label>
                    <Input
                      id="edit-date"
                      type="date"
                      value={editEventDate}
                      onChange={(e) => setEditEventDate(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="edit-notes">{t.home.notesLabel}</Label>
                  <Textarea
                    id="edit-notes"
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingDetails(false)}
                  >
                    {t.manage.cancel}
                  </Button>
                  <Button size="sm" type="submit" disabled={savingDetails}>
                    {savingDetails ? t.manage.saving : t.manage.saveChanges}
                  </Button>
                </div>
              </form>
            </CardContent>
          )}
        </Card>

        {isDraft ? (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1b4332] text-[#f4c430]">
                  <UserPlus className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-xl font-bold text-stone-900">
                    {t.manage.participantsTitle} ({participants.length})
                  </h2>
                  <p className="text-xs text-stone-500">{t.manage.participantsHint}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <form
                onSubmit={handleAddParticipant}
                className="grid gap-3 sm:grid-cols-12 items-end rounded-xl border border-stone-200 bg-[#faf6ee] p-4"
              >
                <div className="sm:col-span-4">
                  <Label htmlFor="p-name">{t.manage.nameLabel}</Label>
                  <Input
                    id="p-name"
                    required
                    placeholder={t.manage.namePlaceholder}
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Label htmlFor="p-phone">{t.manage.phoneLabel}</Label>
                  <Input
                    id="p-phone"
                    placeholder={t.manage.phonePlaceholder}
                    value={pPhone}
                    onChange={(e) => setPPhone(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Label htmlFor="p-email">{t.manage.emailLabel}</Label>
                  <Input
                    id="p-email"
                    type="email"
                    placeholder={t.manage.emailPlaceholder}
                    value={pEmail}
                    onChange={(e) => setPEmail(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button
                    type="submit"
                    className="w-full h-11"
                    disabled={addingParticipant}
                  >
                    {t.manage.addButton}
                  </Button>
                </div>
              </form>

              {participantError && <Alert tone="danger">{participantError}</Alert>}

              {participants.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 py-10 text-center text-sm text-stone-500">
                  {t.manage.noParticipantsPrefix} {MIN_PARTICIPANTS}{' '}
                  {t.manage.noParticipantsSuffix}
                </div>
              ) : (
                <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white overflow-hidden">
                  {participants.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-stone-50/70"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ParticipantAvatar name={p.name} size="sm" />
                        <div className="min-w-0">
                          <p className="font-semibold text-stone-900 truncate">
                            {p.name}
                          </p>
                          <p className="text-xs text-stone-500 truncate">
                            {[p.phone, p.email].filter(Boolean).join(' · ') ||
                              t.manage.readyForShare}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove ${p.name}`}
                        onClick={() => handleDeleteParticipant(p.id)}
                        className="text-stone-400 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-col gap-4 rounded-2xl bg-[#1b4332] p-5 text-white sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-display text-lg font-bold text-[#fde68a]">
                    {t.manage.readyToDrawTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-100/85">
                    {remainingNeeded === 1
                      ? t.manage.addMoreOne
                      : remainingNeeded > 1
                        ? formatTemplate(t.manage.addMoreMany, {
                            count: remainingNeeded,
                          })
                        : t.manage.readyToDrawHint}
                  </p>
                </div>
                <Button
                  size="lg"
                  variant="secondary"
                  disabled={remainingNeeded > 0 || runningDraw}
                  onClick={handleRunDraw}
                  className="shrink-0"
                >
                  <Shuffle className="h-4 w-4" />
                  {runningDraw ? t.manage.drawingButton : t.manage.runDrawButton}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Live progress overview */}
            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="p-4">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-stone-600">{t.manage.matchesUnwrapped}</span>
                  <span className="text-[#1b4332]">
                    {openedCount} {t.manage.ofWord} {participants.length} ({openedPct}%)
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-200/80">
                  <div
                    className="h-full rounded-full bg-[#1b4332] transition-all duration-500"
                    style={{ width: `${openedPct}%` }}
                  />
                </div>
              </Card>

              <Card className="p-4">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-stone-600">{t.manage.wishlistsReady}</span>
                  <span className="text-[#d94832]">
                    {wishlistCount} {t.manage.ofWord} {participants.length} ({wishlistPct}%)
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-200/80">
                  <div
                    className="h-full rounded-full bg-[#d94832] transition-all duration-500"
                    style={{ width: `${wishlistPct}%` }}
                  />
                </div>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#d94832] text-white">
                    <Gift className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl font-bold text-stone-900">
                      {t.manage.shareTitle} ({participants.length})
                    </h2>
                    <p className="text-xs text-stone-500">{t.manage.shareHint}</p>
                  </div>
                </div>
                {capabilities.email && anyParticipantHasEmail && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={sendingAllEmails}
                    onClick={() => handleSendEmail()}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {sendingAllEmails ? t.manage.sending : t.manage.emailEveryone}
                  </Button>
                )}
              </CardHeader>

              <CardContent>
                <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white overflow-hidden">
                  {participants.map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-stone-50/70 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ParticipantAvatar name={p.name} />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-stone-900">{p.name}</span>
                            <Badge tone={p.viewedAt ? 'success' : 'neutral'}>
                              {p.viewedAt
                                ? t.manage.unwrappedBadge
                                : t.manage.pendingBadge}
                            </Badge>
                            <Badge tone={p.wishlistUpdatedAt ? 'festive' : 'neutral'}>
                              {p.wishlistUpdatedAt
                                ? t.manage.wishlistReadyBadge
                                : t.manage.noWishlistBadge}
                            </Badge>
                          </div>
                          {(p.phone || p.email) && (
                            <p className="text-xs text-stone-500 truncate">
                              {[p.phone, p.email].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <ShareActions
                        participant={p}
                        drawName={draw.name}
                        emailEnabled={capabilities.email}
                        sendingEmail={sendingEmailId === p.id}
                        onSendEmail={(id) => handleSendEmail(id)}
                      />
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {revealedMatches && (
              <Card className="border-rose-200 bg-rose-50/70">
                <CardHeader className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-rose-900">
                    <Eye className="h-5 w-5" />
                    <h2 className="font-display text-lg font-bold">
                      {t.manage.emergencyListTitle}
                    </h2>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setRevealedMatches(null)}
                  >
                    {t.manage.hideList}
                  </Button>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y divide-rose-200/70 rounded-xl border border-rose-200 bg-white">
                    {revealedMatches.map((m) => (
                      <li
                        key={m.giverId}
                        className="flex items-center justify-between px-4 py-3 text-sm"
                      >
                        <span className="font-semibold text-stone-900">
                          {m.giverName}
                        </span>
                        <span className="text-xs font-medium text-[#d94832]">
                          {t.manage.buysFor}
                        </span>
                        <span className="font-bold text-[#1b4332]">
                          {m.recipientName}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            <Card>
              <button
                type="button"
                onClick={() => setDangerOpen((v) => !v)}
                className="flex w-full items-center justify-between px-5 py-4 text-left cursor-pointer hover:bg-stone-50/60 rounded-2xl transition-colors"
              >
                <div className="flex items-center gap-2 text-stone-700">
                  <AlertTriangle className="h-4 w-4 text-[#d94832]" />
                  <span className="text-sm font-semibold">{t.manage.dangerToggle}</span>
                </div>
                {dangerOpen ? (
                  <ChevronUp className="h-4 w-4 text-stone-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-stone-400" />
                )}
              </button>

              {dangerOpen && (
                <CardContent className="border-t border-dashed border-stone-200 pt-4 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-stone-900">
                        {t.manage.emergencyTitle}
                      </p>
                      <p className="text-xs text-stone-500">{t.manage.emergencyDesc}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-rose-300 text-rose-800 hover:bg-rose-50 shrink-0"
                      onClick={() => {
                        setDangerError(null);
                        setRevealModalOpen(true);
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {t.manage.emergencyButton}
                    </Button>
                  </div>

                  <div className="border-t border-stone-100 pt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-stone-900">
                        {t.manage.resetTitle}
                      </p>
                      <p className="text-xs text-stone-500">{t.manage.resetDesc}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="danger"
                      className="shrink-0"
                      onClick={() => {
                        setDangerError(null);
                        setResetModalOpen(true);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {t.manage.resetButton}
                    </Button>
                  </div>
                </CardContent>
              )}
            </Card>
          </>
        )}
      </main>

      <DangerModal
        open={revealModalOpen}
        title={t.manage.emergencyTitle}
        description={t.manage.emergencyModalDesc}
        requiredPhrase={EMERGENCY_REVEAL_PHRASE}
        confirmLabel={t.manage.emergencyConfirm}
        busy={dangerBusy}
        error={dangerError}
        onClose={() => setRevealModalOpen(false)}
        onConfirm={handleEmergencyReveal}
      />

      <DangerModal
        open={resetModalOpen}
        title={t.manage.resetTitle}
        description={t.manage.resetModalDesc}
        requiredPhrase={RESET_DRAW_PHRASE}
        confirmLabel={t.manage.resetConfirm}
        busy={dangerBusy}
        error={dangerError}
        onClose={() => setResetModalOpen(false)}
        onConfirm={handleResetDraw}
      />
    </div>
  );
}
