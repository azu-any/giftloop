import { MAX_WISHLIST_ITEMS } from '@onlinedraw/shared';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import type { WishlistItem } from '@/lib/api';
import { formatTemplate, useI18n } from '@/lib/i18n';
import { Alert, Badge, Button, Input, Label, Textarea } from './ui';

interface DraftItem {
  id?: string;
  title: string;
  url: string;
  priceHint: string;
  notes: string;
}

interface WishlistEditorProps {
  initialItems: WishlistItem[];
  drawIsDrawn: boolean;
  saving: boolean;
  saveFeedback: { tone: 'success' | 'warning' | 'danger'; text: string } | null;
  onSave: (
    items: Array<{
      id?: string;
      title: string;
      url?: string | null;
      priceHint?: string | null;
      notes?: string | null;
    }>,
    notifySanta: boolean,
  ) => Promise<void>;
}

export function WishlistEditor({
  initialItems,
  drawIsDrawn,
  saving,
  saveFeedback,
  onSave,
}: WishlistEditorProps) {
  const { t } = useI18n();

  const [items, setItems] = useState<DraftItem[]>(() =>
    initialItems.map((item) => ({
      id: item.id,
      title: item.title,
      url: item.url ?? '',
      priceHint: item.priceHint ?? '',
      notes: item.notes ?? '',
    })),
  );

  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setItems(
      initialItems.map((item) => ({
        id: item.id,
        title: item.title,
        url: item.url ?? '',
        priceHint: item.priceHint ?? '',
        notes: item.notes ?? '',
      })),
    );
    setDirty(false);
  }, [initialItems]);

  function handleAddItem(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const title = newTitle.trim();
    if (!title) {
      setFormError(t.wishlist.errNoTitle);
      return;
    }

    const url = newUrl.trim();
    if (url) {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setFormError(t.wishlist.errBadProto);
          return;
        }
      } catch {
        setFormError(t.wishlist.errBadUrl);
        return;
      }
    }

    if (items.length >= MAX_WISHLIST_ITEMS) {
      setFormError(
        formatTemplate(t.wishlist.errMaxItems, { max: MAX_WISHLIST_ITEMS }),
      );
      return;
    }

    setItems((prev) => [
      ...prev,
      {
        title,
        url,
        priceHint: newPrice.trim(),
        notes: newNotes.trim(),
      },
    ]);
    setNewTitle('');
    setNewUrl('');
    setNewPrice('');
    setNewNotes('');
    setDirty(true);
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
    setDirty(true);
  }

  function moveItem(idx: number, direction: -1 | 1) {
    const target = idx + direction;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const temp = copy[idx]!;
      copy[idx] = copy[target]!;
      copy[target] = temp;
      return copy;
    });
    setDirty(true);
  }

  async function handleSave(notifySanta: boolean) {
    await onSave(
      items.map((item) => ({
        id: item.id,
        title: item.title,
        url: item.url || null,
        priceHint: item.priceHint || null,
        notes: item.notes || null,
      })),
      notifySanta,
    );
    setDirty(false);
  }

  return (
    <div className="space-y-5">
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-rose-200 bg-[#faf6ee] py-7 px-4 text-center text-sm text-stone-600">
          {t.wishlist.empty}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item, idx) => (
            <li
              key={item.id ?? `${item.title}-${idx}`}
              className="flex items-start justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4 transition-colors hover:border-stone-300"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-stone-900 text-sm">
                    {item.title}
                  </span>
                  {item.priceHint && (
                    <Badge tone="warning">{item.priceHint}</Badge>
                  )}
                </div>
                {item.notes && (
                  <p className="text-xs leading-relaxed text-stone-600">{item.notes}</p>
                )}
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1b4332] hover:underline break-all"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    {item.url}
                  </a>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  aria-label="Move item up"
                  onClick={() => moveItem(idx, -1)}
                  className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  aria-label="Move item down"
                  onClick={() => moveItem(idx, 1)}
                  className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${item.title}`}
                  onClick={() => removeItem(idx)}
                  className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-100 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={handleAddItem}
        className="rounded-xl border border-stone-200 bg-[#faf6ee] p-4 space-y-3"
      >
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#d94832]">
          <Sparkles className="h-3.5 w-3.5" />
          {t.wishlist.addHeading}
        </p>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
            <Label htmlFor="wl-title">{t.wishlist.itemNameLabel}</Label>
            <Input
              id="wl-title"
              maxLength={120}
              placeholder={t.wishlist.itemNamePlaceholder}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="wl-price">{t.wishlist.priceLabel}</Label>
            <Input
              id="wl-price"
              maxLength={40}
              placeholder={t.wishlist.pricePlaceholder}
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="wl-url">{t.wishlist.urlLabel}</Label>
          <Input
            id="wl-url"
            type="url"
            placeholder="https://..."
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="wl-notes">{t.wishlist.notesLabel}</Label>
          <Textarea
            id="wl-notes"
            rows={2}
            maxLength={500}
            placeholder={t.wishlist.notesPlaceholder}
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
          />
        </div>

        {formError && <Alert tone="danger">{formError}</Alert>}

        <Button type="submit" variant="outline" size="sm">
          <Plus className="h-4 w-4 text-[#1b4332]" />
          {t.wishlist.addToList}
        </Button>
      </form>

      {saveFeedback && (
        <Alert tone={saveFeedback.tone} className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{saveFeedback.text}</span>
        </Alert>
      )}

      <div className="space-y-2.5 pt-1">
        <Button
          size="lg"
          className="w-full"
          disabled={saving}
          onClick={() => void handleSave(true)}
        >
          <Send className="h-4 w-4" />
          {saving
            ? t.wishlist.saving
            : drawIsDrawn
              ? t.wishlist.saveAndNotify
              : t.wishlist.saveOnly}
        </Button>
        <p className="text-center text-xs text-stone-500">
          {dirty ? t.wishlist.unsavedHint : t.wishlist.savedHint}
        </p>
      </div>
    </div>
  );
}
