import {
  Bell,
  BellOff,
  Calendar,
  ExternalLink,
  Gift,
  Heart,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
import { api, ApiError, type ParticipantViewResponse } from '@/lib/api';
import {
  disableBrowserPush,
  enableBrowserPush,
  isPushSupported,
} from '@/lib/push';
import { formatIsoDate, formatTimestamp } from '@/lib/utils';

export function ParticipantPage() {
  const { token = '' } = useParams<{ token: string }>();

  const [data, setData] = useState<ParticipantViewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ status: number; message: string } | null>(
    null,
  );

  const [revealing, setRevealing] = useState(false);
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
          text: 'Wish list push notifications turned off for this device.',
        });
      } else {
        await enableBrowserPush(token);
        setData((prev) => (prev ? { ...prev, isPushSubscribed: true } : prev));
        setPushFeedback({
          tone: 'success',
          text: 'Notifications enabled! You’ll be alerted as soon as their wish list updates.',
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
      const res = await api.saveWishlist(token, { items, notifySanta });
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

      if (data?.draw.status !== 'drawn') {
        setWishlistFeedback({
          tone: 'success',
          text: 'Wish list saved! Your Secret Santa will see it once names are drawn.',
        });
      } else if (res.notification.notified) {
        const channels: string[] = [];
        if (res.notification.pushSent > 0) channels.push('push notification');
        if (res.notification.emailSent) channels.push('email');
        setWishlistFeedback({
          tone: 'success',
          text: `Wish list saved! Your Secret Santa was notified via ${channels.join(' & ')}.`,
        });
      } else if (res.notification.skippedCooldown) {
        setWishlistFeedback({
          tone: 'success',
          text: 'Wish list updated! (Your Secret Santa was already notified a moment ago.)',
        });
      } else {
        setWishlistFeedback({
          tone: 'warning',
          text: 'Wish list saved! Your Secret Santa can view it anytime on their link (they haven’t enabled push/email alerts yet).',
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

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <BrandHeader subtitle="Private Gift Link" />
        <main className="mx-auto max-w-2xl w-full px-4 py-16 text-center text-stone-500">
          Opening your invite...
        </main>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen flex flex-col">
        <BrandHeader subtitle="Private Gift Link" />
        <main className="mx-auto max-w-lg w-full px-4 py-16">
          <Card>
            <CardContent className="pt-6 text-center space-y-4">
              <h1 className="font-display text-2xl font-bold text-stone-900">
                {loadError?.status === 410
                  ? 'This gift exchange has expired'
                  : 'Invite link not found'}
              </h1>
              <p className="text-sm text-stone-600">
                {loadError?.message ??
                  'Ask the organizer to send you a fresh invite link.'}
              </p>
              <Link
                to="/"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-emerald-900 to-teal-800 px-5 text-sm font-semibold text-white shadow-md hover:from-emerald-800 hover:to-teal-700"
              >
                Go to GiftLoop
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

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:px-6 sm:py-10 space-y-6">
        {/* Draw overview */}
        <section className="text-center space-y-2.5">
          <Badge tone="festive" className="px-3.5 py-1">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Private page for {self.name}
          </Badge>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-stone-900">
            {draw.name}
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-stone-600">
            {draw.budget && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50/90 px-3 py-1">
                <Wallet className="h-3.5 w-3.5 text-amber-700" />
                Budget: <strong className="text-stone-900">{draw.budget}</strong>
              </span>
            )}
            {draw.eventDate && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-3 py-1">
                <Calendar className="h-3.5 w-3.5 text-emerald-700" />
                Exchange:{' '}
                <strong className="text-stone-900">
                  {formatIsoDate(draw.eventDate)}
                </strong>
              </span>
            )}
          </div>
          {draw.notes && (
            <p className="mx-auto max-w-xl rounded-2xl border border-white/90 bg-white/80 px-4 py-3 text-sm text-stone-700 shadow-2xs ring-1 ring-stone-200/70">
              {draw.notes}
            </p>
          )}
        </section>

        {/* Match reveal card */}
        {hasMatch ? (
          <UnwrapCard
            participantName={self.name}
            matchName={match?.name ?? null}
            revealing={revealing}
            onReveal={handleReveal}
          />
        ) : (
          <Alert tone="warning">
            The organizer hasn&apos;t drawn names yet. You can already add your wish
            list below so it&apos;s ready when the draw happens!
          </Alert>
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
                    {match.name}&apos;s Wish List
                  </h2>
                </div>
                {match.wishlistUpdatedAt && (
                  <span className="text-xs text-stone-400">
                    Updated {formatTimestamp(match.wishlistUpdatedAt)}
                  </span>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {match.wishlistItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/40 p-6 text-center text-sm text-stone-600">
                  {match.name} hasn&apos;t added any wish list items yet. Tap{' '}
                  <strong className="text-emerald-900">Notify Me</strong> below to get
                  pinged the moment they do!
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {match.wishlistItems.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-2xl border border-stone-200/80 bg-gradient-to-r from-white to-emerald-50/35 p-4 space-y-1.5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-emerald-200"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-stone-900 text-sm">
                          {item.title}
                        </span>
                        {item.priceHint && (
                          <Badge tone="warning">{item.priceHint}</Badge>
                        )}
                      </div>
                      {item.notes && (
                        <p className="text-xs leading-relaxed text-stone-600">
                          {item.notes}
                        </p>
                      )}
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-700 hover:underline break-all"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" />
                          Open store link
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {/* Web Push opt-in bar */}
              {capabilities.webPush && (
                <div className="rounded-2xl border border-emerald-200/90 bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-amber-50/60 p-4 space-y-2.5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-xs text-emerald-950">
                      <p className="font-bold">
                        {isPushSubscribed
                          ? `Alerts active for ${match.name}'s wish list`
                          : `Get notified when ${match.name} updates their wish list`}
                      </p>
                      <p className="mt-0.5 text-emerald-900/80">
                        Free browser push alert—no account or email needed.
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
                          {pushBusy ? 'Updating...' : 'Turn Off Alerts'}
                        </>
                      ) : (
                        <>
                          <Bell className="h-3.5 w-3.5" />
                          {pushBusy ? 'Enabling...' : 'Notify Me'}
                        </>
                      )}
                    </Button>
                  </div>

                  {!isPushSupported() && (
                    <p className="text-xs text-stone-500">
                      Tip: On iPhone/iPad Safari, tap Share → &ldquo;Add to Home
                      Screen&rdquo; to enable push notifications.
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

        {/* My Wish List */}
        <Card>
          <CardHeader className="border-b border-dashed border-stone-200 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#d94832] text-white">
                <Heart className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-stone-900">
                  My Wish List
                </h2>
                <p className="text-xs text-stone-500">
                  Add gift ideas, sizes, or store links—we&apos;ll anonymously alert
                  your Secret Santa when you save.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <WishlistEditor
              initialItems={self.wishlistItems}
              drawIsDrawn={draw.status === 'drawn'}
              saving={savingWishlist}
              saveFeedback={wishlistFeedback}
              onSave={handleSaveWishlist}
            />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
