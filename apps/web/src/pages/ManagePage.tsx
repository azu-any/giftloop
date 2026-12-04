import {
  buildAdminSelfWhatsAppUrl,
  EMERGENCY_REVEAL_PHRASE,
  MIN_PARTICIPANTS,
  RESET_DRAW_PHRASE,
} from '@onlinedraw/shared';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Ban,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  Heart,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  RotateCcw,
  ShieldAlert,
  Shuffle,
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

  const [exclPersonA, setExclPersonA] = useState('');
  const [exclPersonB, setExclPersonB] = useState('');
  const [exclMutual, setExclMutual] = useState(true);
  const [addingExclusion, setAddingExclusion] = useState(false);
  const [exclusionError, setExclusionError] = useState<string | null>(null);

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
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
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
              exclusions: prev.exclusions.filter(
                (ex) =>
                  ex.participantId !== participantId &&
                  ex.excludedParticipantId !== participantId,
              ),
            }
          : prev,
      );
      if (exclPersonA === participantId) setExclPersonA('');
      if (exclPersonB === participantId) setExclPersonB('');
    } catch (err) {
      setActionBanner({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Failed to remove participant.',
      });
    }
  }

  async function handleAddExclusion(e: FormEvent) {
    e.preventDefault();
    if (!exclPersonA || !exclPersonB) return;
    setExclusionError(null);
    setAddingExclusion(true);
    try {
      const { exclusions: nextExclusions } = await api.addExclusion(adminToken, {
        participantId: exclPersonA,
        excludedParticipantId: exclPersonB,
        mutual: exclMutual,
      });
      setData((prev) =>
        prev && !prev.locked ? { ...prev, exclusions: nextExclusions } : prev,
      );
      setExclPersonA('');
      setExclPersonB('');
    } catch (err) {
      setExclusionError(
        err instanceof ApiError ? err.message : 'Could not add exclusion rule.',
      );
    } finally {
      setAddingExclusion(false);
    }
  }

  async function handleDeleteExclusion(exclusionId: string, mutual: boolean) {
    setExclusionError(null);
    try {
      const { exclusions: nextExclusions } = await api.deleteExclusion(
        adminToken,
        exclusionId,
        mutual,
      );
      setData((prev) =>
        prev && !prev.locked ? { ...prev, exclusions: nextExclusions } : prev,
      );
    } catch (err) {
      setExclusionError(
        err instanceof ApiError ? err.message : 'Could not remove exclusion rule.',
      );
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
      const isImpossible =
        err instanceof ApiError && err.code === 'IMPOSSIBLE_DRAW';
      setActionBanner({
        tone: 'danger',
        text: isImpossible
          ? t.manage.exclusionsImpossibleError
          : err instanceof ApiError
            ? err.message
            : 'Could not run draw.',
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
      const result = await api.sendInviteEmails(adminToken, {
        participantId,
        locale,
      });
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
        <main className="mx-auto max-w-5xl w-full px-4 py-16 text-center text-stone-500">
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
            <CardHeader className="border-b border-dashed border-stone-200 pb-4">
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
            <CardContent className="pt-5">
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

  const { draw, participants, exclusions, capabilities } = data;
  const isDraft = draw.status === 'draft';
  const remainingNeeded = Math.max(0, MIN_PARTICIPANTS - participants.length);
  const anyParticipantHasEmail = participants.some((p) => Boolean(p.email));
  const openedCount = participants.filter((p) => p.viewedAt !== null).length;
  const wishlistCount = participants.filter(
    (p) => p.wishlistItems.length > 0,
  ).length;
  const openedPct = participants.length
    ? Math.round((openedCount / participants.length) * 100)
    : 0;
  const wishlistPct = participants.length
    ? Math.round((wishlistCount / participants.length) * 100)
    : 0;

  const participantById = new Map(participants.map((p) => [p.id, p]));
  const exclusionKeySet = new Set(
    exclusions.map((ex) => `${ex.participantId}->${ex.excludedParticipantId}`),
  );
  const displayExclusions: Array<{
    id: string;
    aName: string;
    bName: string;
    mutual: boolean;
  }> = [];
  const seenMutualPairs = new Set<string>();
  for (const ex of exclusions) {
    const a = participantById.get(ex.participantId);
    const b = participantById.get(ex.excludedParticipantId);
    if (!a || !b) continue;
    const isMutual = exclusionKeySet.has(
      `${ex.excludedParticipantId}->${ex.participantId}`,
    );
    if (isMutual) {
      const pairKey = [ex.participantId, ex.excludedParticipantId].sort().join('|');
      if (seenMutualPairs.has(pairKey)) continue;
      seenMutualPairs.add(pairKey);
    }
    displayExclusions.push({
      id: ex.id,
      aName: a.name,
      bName: b.name,
      mutual: isMutual,
    });
  }

  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader subtitle={t.nav.organizerDashboard} />

      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12 space-y-7"
      >
        {/* Editorial Top Header (mirrors HomePage rhythm) */}
        <section className="flex flex-col gap-4 border-b border-dashed border-stone-300 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b93824]">
                {t.nav.organizerDashboard}
              </p>
              <span className="text-stone-300">·</span>
              <Badge tone={isDraft ? 'warning' : 'success'}>
                {isDraft ? t.manage.statusDraft : t.manage.statusDrawn}
              </Badge>
              {draw.hasPasscode && (
                <Badge tone="festive">
                  <Lock className="h-3 w-3" />
                  {t.manage.passcodeLocked}
                </Badge>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-stone-900">
              {draw.name}
            </h1>

            <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-stone-600">
              {draw.budget && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#fffdf9] px-3 py-1">
                  <Wallet className="h-3.5 w-3.5 text-[#a16207]" aria-hidden="true" />
                  {t.manage.budgetPrefix}{' '}
                  <strong className="text-stone-900">{draw.budget}</strong>
                </span>
              )}
              {draw.eventDate && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#fffdf9] px-3 py-1">
                  <Calendar className="h-3.5 w-3.5 text-[#1b4332]" aria-hidden="true" />
                  {t.manage.exchangePrefix}{' '}
                  <strong className="text-stone-900">
                    {formatIsoDate(draw.eventDate, locale)}
                  </strong>
                </span>
              )}
              {!isDraft && displayExclusions.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#fffdf9] px-3 py-1">
                  <Ban className="h-3.5 w-3.5 text-[#b93824]" aria-hidden="true" />
                  <strong className="text-stone-900">
                    {formatTemplate(
                      displayExclusions.length === 1
                        ? t.manage.exclusionsActiveSummary
                        : t.manage.exclusionsActiveSummaryPlural,
                      { count: displayExclusions.length },
                    )}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditingDetails((v) => !v)}
            className="self-start sm:self-end shrink-0"
          >
            <Pencil className="h-3.5 w-3.5" />
            {editingDetails ? t.manage.cancel : t.manage.editDetails}
          </Button>
        </section>

        {/* Inline Edit Details Drawer */}
        {editingDetails && (
          <Card>
            <CardContent className="pt-5">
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
          </Card>
        )}

        {/* Audit & Action Alerts */}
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

        {/* Main 2-column Editorial Layout */}
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Primary Column: Roster or Invite Links */}
          <div className="lg:col-span-8 space-y-6">
            {isDraft ? (
              <>
              <Card>
                <CardHeader className="border-b border-dashed border-stone-200 pb-4">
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

                <CardContent className="pt-5 space-y-5">
                  <form
                    onSubmit={handleAddParticipant}
                    className="rounded-xl border border-stone-200 bg-[#faf6ee] p-4 space-y-3"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="p-name">{t.manage.nameLabel}</Label>
                        <Input
                          id="p-name"
                          required
                          placeholder={t.manage.namePlaceholder}
                          value={pName}
                          onChange={(e) => setPName(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="p-phone">{t.manage.phoneLabel}</Label>
                        <Input
                          id="p-phone"
                          placeholder={t.manage.phonePlaceholder}
                          value={pPhone}
                          onChange={(e) => setPPhone(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <Label htmlFor="p-email">{t.manage.emailLabel}</Label>
                        <Input
                          id="p-email"
                          type="email"
                          placeholder={t.manage.emailPlaceholder}
                          value={pEmail}
                          onChange={(e) => setPEmail(e.target.value)}
                        />
                      </div>
                      <Button
                        type="submit"
                        className="h-11 sm:px-6 shrink-0"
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
                          className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[#faf6ee]/60"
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
                            aria-label={formatTemplate(t.a11y.removeItem, {
                              name: p.name,
                            })}
                            onClick={() => handleDeleteParticipant(p.id)}
                            className="text-stone-600 hover:text-rose-800"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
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
                      <Shuffle className="h-4 w-4" aria-hidden="true" />
                      {runningDraw ? t.manage.drawingButton : t.manage.runDrawButton}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {participants.length >= 2 && (
                <Card>
                  <CardHeader className="border-b border-dashed border-stone-200 pb-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#b93824] text-white"
                        aria-hidden="true"
                      >
                        <Ban className="h-4 w-4" />
                      </span>
                      <div>
                        <h2 className="font-display text-xl font-bold text-stone-900">
                          {t.manage.exclusionsTitle}
                          {displayExclusions.length > 0
                            ? ` (${displayExclusions.length})`
                            : ''}
                        </h2>
                        <p className="text-xs text-stone-600">
                          {t.manage.exclusionsHint}
                        </p>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="pt-5 space-y-4">
                    <form
                      onSubmit={handleAddExclusion}
                      className="rounded-xl border border-stone-200 bg-[#faf6ee] p-4 space-y-3"
                    >
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <Label htmlFor="excl-person-a">
                            {t.manage.exclusionsPersonALabel}
                          </Label>
                          <select
                            id="excl-person-a"
                            value={exclPersonA}
                            onChange={(e) => {
                              const nextA = e.target.value;
                              setExclPersonA(nextA);
                              if (nextA && nextA === exclPersonB) {
                                setExclPersonB('');
                              }
                            }}
                            className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 transition-colors focus:border-[#1b4332] focus:outline-none focus:ring-2 focus:ring-[#1b4332]/20"
                          >
                            <option value="">
                              {t.manage.exclusionsSelectPlaceholder}
                            </option>
                            {participants.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <Label htmlFor="excl-person-b">
                            {t.manage.exclusionsPersonBLabel}
                          </Label>
                          <select
                            id="excl-person-b"
                            value={exclPersonB}
                            onChange={(e) => setExclPersonB(e.target.value)}
                            className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 transition-colors focus:border-[#1b4332] focus:outline-none focus:ring-2 focus:ring-[#1b4332]/20"
                          >
                            <option value="">
                              {t.manage.exclusionsSelectPlaceholder}
                            </option>
                            {participants
                              .filter((p) => p.id !== exclPersonA)
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <label
                          htmlFor="excl-mutual"
                          className="inline-flex items-center gap-2.5 text-xs font-medium text-stone-700 cursor-pointer select-none"
                        >
                          <input
                            id="excl-mutual"
                            type="checkbox"
                            checked={exclMutual}
                            onChange={(e) => setExclMutual(e.target.checked)}
                            className="h-4 w-4 rounded border-stone-300 accent-[#1b4332] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
                          />
                          <span>{t.manage.exclusionsMutualLabel}</span>
                        </label>

                        <Button
                          type="submit"
                          size="sm"
                          disabled={
                            !exclPersonA ||
                            !exclPersonB ||
                            exclPersonA === exclPersonB ||
                            addingExclusion
                          }
                          className="shrink-0"
                        >
                          {addingExclusion
                            ? t.manage.exclusionsAddingButton
                            : t.manage.exclusionsAddButton}
                        </Button>
                      </div>
                    </form>

                    {exclusionError && <Alert tone="danger">{exclusionError}</Alert>}

                    {displayExclusions.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-stone-300 bg-white/60 px-4 py-4 text-center text-xs text-stone-600">
                        {t.manage.exclusionsEmpty}
                      </p>
                    ) : (
                      <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white overflow-hidden">
                        {displayExclusions.map((rule) => (
                          <li
                            key={rule.id}
                            className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-semibold text-stone-900">
                                {rule.aName}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-[#b93824] border border-rose-200">
                                {rule.mutual ? (
                                  <ArrowLeftRight
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <ArrowRight
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                )}
                                {rule.mutual
                                  ? t.manage.exclusionsMutualConnector
                                  : t.manage.exclusionsOneWayConnector}
                              </span>
                              <span className="font-semibold text-stone-900">
                                {rule.bName}
                              </span>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={formatTemplate(
                                t.manage.exclusionsRemoveAria,
                                { a: rule.aName, b: rule.bName },
                              )}
                              onClick={() =>
                                handleDeleteExclusion(rule.id, rule.mutual)
                              }
                              className="text-stone-600 hover:text-rose-800 shrink-0"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              )}
              </>
            ) : (
              <>
                <Card>
                  <CardHeader className="border-b border-dashed border-stone-200 pb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="font-display text-xl font-bold text-stone-900">
                        {t.manage.shareTitle}
                      </h2>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {t.manage.shareHint}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const allExpanded =
                            participants.length > 0 &&
                            participants.every((p) => expandedIds.has(p.id));
                          setExpandedIds(
                            allExpanded
                              ? new Set()
                              : new Set(participants.map((p) => p.id)),
                          );
                        }}
                      >
                        <Heart className="h-3.5 w-3.5 text-[#1b4332]" />
                        {participants.length > 0 &&
                        participants.every((p) => expandedIds.has(p.id))
                          ? t.manage.collapseAllWishlists
                          : t.manage.expandAllWishlists}
                      </Button>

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
                    </div>
                  </CardHeader>

                  <CardContent className="pt-4">
                    <ul className="divide-y divide-stone-200/80 rounded-xl border border-stone-200 bg-white overflow-hidden">
                      {participants.map((p) => {
                        const isOpen = expandedIds.has(p.id);
                        const toggleOpen = () => {
                          setExpandedIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(p.id)) {
                              next.delete(p.id);
                            } else {
                              next.add(p.id);
                            }
                            return next;
                          });
                        };

                        return (
                          <li key={p.id} className="transition-colors">
                            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                              <button
                                type="button"
                                aria-expanded={isOpen}
                                onClick={toggleOpen}
                                className="group flex items-center gap-3 min-w-0 flex-1 rounded-xl text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
                              >
                                <ParticipantAvatar name={p.name} />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-stone-900 truncate group-hover:text-[#1b4332] transition-colors">
                                      {p.name}
                                    </span>
                                    <ChevronDown
                                      aria-hidden="true"
                                      className={`h-4 w-4 shrink-0 text-stone-600 transition-transform duration-200 ${
                                        isOpen ? 'rotate-180 text-[#1b4332]' : ''
                                      }`}
                                    />
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-2">
                                    <Badge tone={p.viewedAt ? 'success' : 'neutral'}>
                                      {p.viewedAt
                                        ? t.manage.unwrappedBadge
                                        : t.manage.pendingBadge}
                                    </Badge>
                                    <span className="text-xs text-stone-500">
                                      {p.wishlistItems.length > 0
                                        ? `${t.manage.wishlistReadyBadge} (${p.wishlistItems.length})`
                                        : t.manage.noWishlistBadge}
                                    </span>
                                  </div>
                                </div>
                              </button>

                              <ShareActions
                                participant={p}
                                drawName={draw.name}
                                emailEnabled={capabilities.email}
                                sendingEmail={sendingEmailId === p.id}
                                onSendEmail={(id) => handleSendEmail(id)}
                              />
                            </div>

                            {isOpen && (
                              <div className="border-t border-dashed border-stone-200 bg-[#faf6ee]/80 px-4 py-3.5 sm:pl-[4.25rem] space-y-3.5">
                                {p.phone || p.email ? (
                                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-stone-600">
                                    {p.phone && (
                                      <span className="inline-flex items-center gap-1.5">
                                        <Phone className="h-3.5 w-3.5 text-[#1b4332]" />
                                        <span className="font-semibold text-stone-700">
                                          {t.manage.phoneShort}:
                                        </span>{' '}
                                        {p.phone}
                                      </span>
                                    )}
                                    {p.email && (
                                      <span className="inline-flex items-center gap-1.5">
                                        <Mail className="h-3.5 w-3.5 text-[#1b4332]" />
                                        <span className="font-semibold text-stone-700">
                                          {t.manage.emailShort}:
                                        </span>{' '}
                                        {p.email}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <p className="text-xs text-stone-500">
                                    {t.manage.noContactSaved}
                                  </p>
                                )}

                                <div className="border-t border-dashed border-stone-200/90 pt-3">
                                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1b4332]">
                                    <Heart className="h-3.5 w-3.5" />
                                    {t.manage.wishlistLabel}
                                    {p.wishlistItems.length > 0
                                      ? ` (${p.wishlistItems.length})`
                                      : ''}
                                  </p>
                                  {p.wishlistItems.length === 0 ? (
                                    <p className="mt-1.5 text-xs text-stone-500">
                                      {t.manage.noWishlistItemsYet}
                                    </p>
                                  ) : (
                                    <ul className="mt-2 space-y-2">
                                      {p.wishlistItems.map((item) => (
                                        <li
                                          key={item.id}
                                          className="rounded-lg border border-stone-200/90 bg-white px-3 py-2.5 text-xs space-y-1.5"
                                        >
                                          <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 flex-1 flex flex-wrap items-center gap-2 pt-0.5">
                                              <span className="font-semibold text-stone-900">
                                                {item.title}
                                              </span>
                                              {item.priceHint && (
                                                <Badge tone="warning">
                                                  {item.priceHint}
                                                </Badge>
                                              )}
                                            </div>
                                            {item.url && (
                                              <a
                                                href={item.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                title={item.url}
                                                aria-label={t.participant.openStoreLink}
                                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-[#faf6ee] text-[#1b4332] hover:bg-[#f4ede1] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
                                              >
                                                <ExternalLink
                                                  className="h-4 w-4"
                                                  aria-hidden="true"
                                                />
                                              </a>
                                            )}
                                          </div>
                                          {item.notes && (
                                            <p className="w-full text-stone-600 leading-relaxed">
                                              {item.notes}
                                            </p>
                                          )}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              </div>
                            )}
                          </li>
                        );
                      })}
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
                            <span className="text-xs font-medium text-[#b93824]">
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
                    aria-expanded={dangerOpen}
                    onClick={() => setDangerOpen((v) => !v)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left cursor-pointer hover:bg-[#faf6ee]/60 rounded-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1b4332]"
                  >
                    <div className="flex items-center gap-2 text-stone-700">
                      <AlertTriangle className="h-4 w-4 text-[#b93824]" aria-hidden="true" />
                      <span className="text-sm font-semibold">
                        {t.manage.dangerToggle}
                      </span>
                    </div>
                    {dangerOpen ? (
                      <ChevronUp className="h-4 w-4 text-stone-600" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-stone-600" aria-hidden="true" />
                    )}
                  </button>

                  {dangerOpen && (
                    <CardContent className="border-t border-dashed border-stone-200 pt-4 space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-sm font-semibold text-stone-900">
                            {t.manage.emergencyTitle}
                          </p>
                          <p className="text-xs text-stone-500">
                            {t.manage.emergencyDesc}
                          </p>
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
          </div>

          {/* Sticky Right Sidebar: Admin Key, Progress, & Group Note */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            {/* Warm stationery Admin Key card (matches HomePage's Resume box) */}
            <div className="rounded-2xl border border-stone-900/10 bg-[#f4ede1]/90 p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <KeyRound className="h-4 w-4 text-[#1b4332]" />
                {t.manage.saveBannerTitle}
              </div>
              <p className="text-xs leading-relaxed text-stone-600">
                {t.manage.saveBannerHint}
              </p>

              <div className="space-y-2 pt-1">
                <a
                  href={buildAdminSelfWhatsAppUrl({
                    drawName: draw.name,
                    adminUrl,
                    adminToken,
                    locale,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#1b4332] px-3 text-xs font-semibold text-[#fffdf9] shadow-[0_3px_0_rgba(12,35,25,0.28)] transition-colors hover:bg-[#143326]"
                >
                  <MessageCircle className="h-4 w-4 text-[#f4c430]" />
                  {t.manage.saveToWhatsApp}
                </a>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 w-full"
                    onClick={() => copyText(adminUrl, 'link')}
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#1b4332]" />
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
                    className="h-9 w-full"
                    onClick={() => copyText(adminToken, 'code')}
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#1b4332]" />
                        {t.manage.copiedCode}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        {t.manage.copyCode}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {/* Live Progress Card (Drawn mode) */}
            {!isDraft && (
              <Card className="p-5 space-y-4">
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-stone-600">
                      {t.manage.matchesUnwrapped}
                    </span>
                    <span className="font-display text-lg font-bold text-[#1b4332]">
                      {openedCount}/{participants.length}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200/80">
                    <div
                      className="h-full rounded-full bg-[#1b4332] transition-all duration-500"
                      style={{ width: `${openedPct}%` }}
                    />
                  </div>
                </div>

                <div className="border-t border-dashed border-stone-200 pt-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-stone-600">
                      {t.manage.wishlistsReady}
                    </span>
                    <span className="font-display text-lg font-bold text-[#9a6700]">
                      {wishlistCount}/{participants.length}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200/80">
                    <div
                      className="h-full rounded-full bg-[#d99f00] transition-all duration-500"
                      style={{ width: `${wishlistPct}%` }}
                    />
                  </div>
                </div>
              </Card>
            )}

            {/* Group Note & Expiration */}
            {draw.notes && (
              <Card className="p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-600">
                  {t.home.notesLabel}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-stone-700">
                  {draw.notes}
                </p>
              </Card>
            )}

            <p className="px-1 text-xs text-stone-600">
              {t.manage.expiresPrefix} {formatTimestamp(draw.expiresAt, locale)}
            </p>
          </aside>
        </div>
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
