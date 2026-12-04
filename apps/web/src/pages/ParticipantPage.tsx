import {
  Bell,
  BellOff,
  Calendar,
  ExternalLink,
  Gift,
  Heart,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QaThreadCard } from '@/components/QaThreadCard';
import { UnwrapCard } from '@/components/UnwrapCard';
import { WishlistEditor } from '@/components/WishlistEditor';
import {
  Alert,
  Badge,
  BrandHeader,
  Button,
  Card,
  CardContent,
  CardHeader,
} from '@/components/ui';
import {
  api,
  ApiError,
  type ParticipantViewResponse,
  type QaNotificationResult,
} from '@/lib/api';
import { formatTemplate, useI18n } from '@/lib/i18n';
import {
  disableBrowserPush,
  enableBrowserPush,
  isPushSupported,
} from '@/lib/push';
import { formatIsoDate, formatTimestamp } from '@/lib/utils';

export function ParticipantPage() {
  const { token = '' } = useParams<{ token: string }>();
  const { locale, t } = useI18n();

  const [data, setData] = useState<ParticipantViewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ status: number; message: string } | null>(
    null,
  );

  const [revealing, setRevealing] = useState(false);
  const [privacyHidden, setPrivacyHidden] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{
    tone: 'success' | 'danger';
    text: string;
  } | null>(null);

  const [savingWishlist, setSavingWishlist] = useState(false);
  const [wishlistFeedback, setWishlistFeedback] = useState<{
    tone: 'success' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  const loadView = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.getParticipantView(token);
      setData(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setLoadError({ status: err.status, message: err.message });
      } else {
        setLoadError({ status: 500, message: 'Could not load your invite link.' });
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadView();
  }, [loadView]);

  async function handleReveal() {
    setRevealing(true);
    try {
      const res = await api.revealMatch(token);
      setData((prev) =>
        prev
          ? {
              ...prev,
              self: { ...prev.self, viewedAt: res.viewedAt },
              match: res.match,
            }
          : prev,
      );
    } catch (err) {
      setLoadError({
        status: err instanceof ApiError ? err.status : 500,
        message: err instanceof ApiError ? err.message : 'Failed to reveal match.',
      });
    } finally {
      setRevealing(false);
    }
  }

  async function handleTogglePush() {
    if (!data) return;
    setPushBusy(true);
    setPushFeedback(null);
    try {
      if (data.isPushSubscribed) {
        await disableBrowserPush(token);
        setData((prev) => (prev ? { ...prev, isPushSubscribed: false } : prev));
        setPushFeedback({
          tone: 'success',
          text: t.participant.pushDisabledMsg,
        });
      } else {
        await enableBrowserPush(token);
        setData((prev) => (prev ? { ...prev, isPushSubscribed: true } : prev));
        setPushFeedback({
          tone: 'success',
          text: t.participant.pushEnabledMsg,
        });
      }
    } catch (err) {
      setPushFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Could not update notifications.',
      });
    } finally {
      setPushBusy(false);
    }
  }

  async function handleSaveWishlist(
    items: Array<{
      id?: string;
      title: string;
      url?: string | null;
      priceHint?: string | null;
      notes?: string | null;
    }>,
    notifySanta: boolean,
  ) {
    setSavingWishlist(true);
    setWishlistFeedback(null);
    try {
      const res = await api.saveWishlist(token, { items, notifySanta, locale });
      setData((prev) =>
        prev
          ? {
              ...prev,
              self: {
                ...prev.self,
                wishlistUpdatedAt: res.wishlistUpdatedAt,
                wishlistItems: res.wishlistItems,
              },
            }
          : prev,
      );

      if (res.wishlistItems.length === 0) {
        setWishlistFeedback({
          tone: 'success',
          text: t.participant.savedCleared,
        });
      } else if (data?.draw.status !== 'drawn') {
        setWishlistFeedback({
          tone: 'success',
          text: t.participant.savedBeforeDraw,
        });
      } else if (res.notification.notified) {
        const channels: string[] = [];
        if (res.notification.pushSent > 0) channels.push(t.participant.channelPush);
        if (res.notification.emailSent) channels.push(t.participant.channelEmail);
        setWishlistFeedback({
          tone: 'success',
          text: formatTemplate(t.participant.savedNotified, {
            channels: channels.join(t.participant.channelJoin),
          }),
        });
      } else if (res.notification.skippedCooldown) {
        setWishlistFeedback({
          tone: 'success',
          text: t.participant.savedCooldown,
        });
      } else {
        setWishlistFeedback({
          tone: 'warning',
          text: t.participant.savedNoAlerts,
        });
      }
    } catch (err) {
      setWishlistFeedback({
        tone: 'danger',
        text:
          err instanceof ApiError ? err.message : 'Could not save your wish list.',
      });
    } finally {
      setSavingWishlist(false);
    }
  }

  function formatNotificationChannels(notification: QaNotificationResult): string {
    const channels: string[] = [];
    if (notification.pushSent > 0) channels.push(t.participant.channelPush);
    if (notification.emailSent) channels.push(t.participant.channelEmail);
    return channels.join(t.participant.channelJoin);
  }

  async function handleAskMatch(body: string) {
    const res = await api.askMatchQuestion(token, { body, locale });
    const matchName = data?.match?.name ?? '';
    setData((prev) =>
      prev && prev.match
        ? {
            ...prev,
            match: {
              ...prev.match,
              qaMessages: [...prev.match.qaMessages, res.message],
            },
          }
        : prev,
    );

    if (res.notification.notified) {
      return {
        tone: 'success' as const,
        text: formatTemplate(t.qa.askSentNotified, {
          name: matchName,
          channels: formatNotificationChannels(res.notification),
        }),
      };
    }
    return {
      tone: 'success' as const,
      text: formatTemplate(t.qa.askSentNoAlerts, { name: matchName }),
    };
  }

  async function handleReplyToSanta(body: string) {
    const res = await api.replyToSanta(token, { body, locale });
    setData((prev) =>
      prev
        ? {
            ...prev,
            self: {
              ...prev.self,
              qaMessages: [...prev.self.qaMessages, res.message],
            },
          }
        : prev,
    );

    if (res.notification.notified) {
      return {
        tone: 'success' as const,
        text: formatTemplate(t.qa.replySentNotified, {
          channels: formatNotificationChannels(res.notification),
        }),
      };
    }
    return {
      tone: 'success' as const,
      text: t.qa.replySentNoAlerts,
    };
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <BrandHeader subtitle={t.nav.privateGiftLink} />
        <main className="mx-auto max-w-5xl w-full px-4 py-16 text-center text-stone-500">
          {t.participant.loading}
        </main>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen flex flex-col">
        <BrandHeader subtitle={t.nav.privateGiftLink} />
        <main className="mx-auto max-w-lg w-full px-4 py-16">
          <Card>
            <CardContent className="pt-6 text-center space-y-4">
              <h1 className="font-display text-2xl font-bold text-stone-900">
                {loadError?.status === 410
                  ? t.participant.expiredTitle
                  : t.participant.notFoundTitle}
              </h1>
              <p className="text-sm text-stone-600">
                {loadError?.message ?? t.participant.notFoundFallback}
              </p>
              <Link
                to="/"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-[#1b4332] px-5 text-sm font-semibold text-white hover:bg-[#143326]"
              >
                {t.participant.goHome}
              </Link>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const { draw, self, hasMatch, match, isPushSubscribed, capabilities } = data;

  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader subtitle={draw.name} />

      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12 space-y-7"
      >
        {/* Editorial Top Header */}
        <section className="border-b border-dashed border-stone-300 pb-6 space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b93824]">
            {formatTemplate(t.participant.privateBadge, { name: self.name })}
          </p>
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
          </div>
          {draw.notes && (
            <p className="mt-2 max-w-2xl rounded-xl border border-stone-900/10 bg-[#f4ede1]/80 px-4 py-2.5 text-sm text-stone-700">
              {draw.notes}
            </p>
          )}
        </section>

        {/* 2-Column Layout: Match Reveal & Recipient List (Left) + My Wish List Sidebar (Right) */}
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Left Main Column */}
          <div className="lg:col-span-7 space-y-6">
            {hasMatch ? (
              <UnwrapCard
                participantName={self.name}
                matchName={match?.name ?? null}
                revealing={revealing}
                hidden={privacyHidden}
                onToggleHidden={() => setPrivacyHidden((v) => !v)}
                onReveal={handleReveal}
              />
            ) : (
              <Alert tone="warning">{t.participant.notDrawnYet}</Alert>
            )}

            {/* Recipient's wish list (shown once revealed) */}
            {match && (
              <Card>
                <CardHeader className="border-b border-dashed border-stone-200 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1b4332] text-[#f4c430]">
                        <Gift className="h-4 w-4" />
                      </span>
                      <h2 className="font-display text-xl font-bold text-stone-900">
                        {privacyHidden
                          ? t.participant.hiddenWishlistTitle
                          : formatTemplate(t.participant.matchWishlistTitle, {
                              name: match.name,
                            })}
                      </h2>
                    </div>
                    {!privacyHidden && match.wishlistUpdatedAt && (
                      <span className="text-xs text-stone-600">
                        {t.participant.updatedPrefix}{' '}
                        {formatTimestamp(match.wishlistUpdatedAt, locale)}
                      </span>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  {privacyHidden ? (
                    <div className="rounded-xl border border-dashed border-stone-300 bg-[#faf6ee] p-6 text-center text-sm text-stone-600">
                      {t.participant.hiddenWishlistBody}
                    </div>
                  ) : match.wishlistItems.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-emerald-200 bg-[#faf6ee] p-6 text-center text-sm text-stone-600">
                      {formatTemplate(t.participant.emptyMatchWishlistBefore, {
                        name: match.name,
                      })}{' '}
                      <strong className="text-[#1b4332]">
                        {t.participant.emptyMatchWishlistBold}
                      </strong>{' '}
                      {t.participant.emptyMatchWishlistAfter}
                    </div>
                  ) : (
                    <ul className="space-y-2.5">
                      {match.wishlistItems.map((item) => (
                        <li
                          key={item.id}
                          className="rounded-xl border border-stone-200 bg-white p-4 space-y-2 transition-colors hover:border-stone-300"
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0 flex-1 flex flex-wrap items-center gap-2 pt-0.5">
                              <span className="font-bold text-stone-900 text-sm">
                                {item.title}
                              </span>
                              {item.priceHint && (
                                <Badge tone="warning">{item.priceHint}</Badge>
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
                                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                          {item.notes && (
                            <p className="w-full text-xs leading-relaxed text-stone-600">
                              {item.notes}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Web Push opt-in bar */}
                  {capabilities.webPush && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-xs text-emerald-950">
                          <p className="font-bold">
                            {privacyHidden
                              ? isPushSubscribed
                                ? t.participant.hiddenAlertsActive
                                : t.participant.hiddenAlertsPrompt
                              : isPushSubscribed
                                ? formatTemplate(t.participant.alertsActive, {
                                    name: match.name,
                                  })
                                : formatTemplate(t.participant.alertsPrompt, {
                                    name: match.name,
                                  })}
                          </p>
                          <p className="mt-0.5 text-emerald-900/80">
                            {t.participant.alertsHint}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant={isPushSubscribed ? 'outline' : 'primary'}
                          disabled={pushBusy || !isPushSupported()}
                          onClick={() => void handleTogglePush()}
                          className="shrink-0"
                        >
                          {isPushSubscribed ? (
                            <>
                              <BellOff className="h-3.5 w-3.5" />
                              {pushBusy
                                ? t.participant.updatingAlerts
                                : t.participant.turnOffAlerts}
                            </>
                          ) : (
                            <>
                              <Bell className="h-3.5 w-3.5" />
                              {pushBusy
                                ? t.participant.enablingAlerts
                                : t.participant.notifyMe}
                            </>
                          )}
                        </Button>
                      </div>

                      {!isPushSupported() && (
                        <p className="text-xs text-stone-500">
                          {t.participant.iosTip}
                        </p>
                      )}

                      {pushFeedback && (
                        <Alert tone={pushFeedback.tone}>{pushFeedback.text}</Alert>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Anonymous Q&A with assigned match (shown once revealed) */}
            {match && (
              <QaThreadCard
                title={
                  privacyHidden
                    ? t.qa.askMatchHiddenTitle
                    : formatTemplate(t.qa.askMatchTitle, { name: match.name })
                }
                subtitle={t.qa.askMatchSubtitle}
                iconTone="pine"
                messages={match.qaMessages}
                selfRole="santa"
                selfLabel={t.qa.santaSelfLabel}
                otherLabel={match.name}
                emptyMessage={formatTemplate(t.qa.askMatchEmpty, {
                  name: match.name,
                })}
                inputId="qa-ask-match"
                inputLabel={t.qa.askMatchInputLabel}
                placeholder={t.qa.askMatchPlaceholder}
                sendLabel={t.qa.askMatchSend}
                sendingLabel={t.qa.askMatchSending}
                hiddenNotice={privacyHidden ? t.qa.askMatchHiddenBody : undefined}
                onSend={handleAskMatch}
              />
            )}
          </div>

          {/* Sticky Right Sidebar: My Wish List + Questions from My Secret Santa */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            <Card>
              <CardHeader className="border-b border-dashed border-stone-200 pb-4">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#b93824] text-white"
                    aria-hidden="true"
                  >
                    <Heart className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl font-bold text-stone-900">
                      {t.participant.myWishlistTitle}
                    </h2>
                    <p className="text-xs text-stone-600">
                      {t.participant.myWishlistHint}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <WishlistEditor
                  initialItems={self.wishlistItems}
                  drawIsDrawn={draw.status === 'drawn'}
                  saving={savingWishlist}
                  saveFeedback={wishlistFeedback}
                  onSave={handleSaveWishlist}
                />
              </CardContent>
            </Card>

            {draw.status === 'drawn' && (
              <QaThreadCard
                title={t.qa.fromSantaTitle}
                subtitle={t.qa.fromSantaSubtitle}
                iconTone="vermilion"
                messages={self.qaMessages}
                selfRole="recipient"
                selfLabel={t.qa.recipientSelfLabel}
                otherLabel={t.qa.santaOtherLabel}
                emptyMessage={t.qa.fromSantaEmpty}
                inputId="qa-reply-santa"
                inputLabel={t.qa.fromSantaInputLabel}
                placeholder={t.qa.fromSantaPlaceholder}
                sendLabel={t.qa.fromSantaSend}
                sendingLabel={t.qa.fromSantaSending}
                onSend={handleReplyToSanta}
              />
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
