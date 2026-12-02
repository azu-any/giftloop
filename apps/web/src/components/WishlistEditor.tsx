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
      setFormError('Please enter an item name.');
      return;
    }

    const url = newUrl.trim();
    if (url) {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setFormError('Store link must start with http:// or https://');
          return;
        }
      } catch {
        setFormError('Please enter a valid URL starting with https://');
        return;
      }
    }

    if (items.length >= MAX_WISHLIST_ITEMS) {
      setFormError(`You can add up to ${MAX_WISHLIST_ITEMS} items.`);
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
      {/* Existing items */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-rose-200 bg-gradient-to-br from-rose-50/50 via-white to-amber-50/50 py-7 px-4 text-center text-sm text-stone-600">
          Your wish list is empty. Drop a few ideas below to make your Secret Santa&apos;s
          day!
        </div>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item, idx) => (
            <li
              key={item.id ?? `${item.title}-${idx}`}
              className="flex items-start justify-between gap-3 rounded-2xl border border-stone-200/80 bg-gradient-to-r from-white via-white to-amber-50/35 p-4 shadow-2xs transition-all hover:border-amber-200"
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
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-700 hover:underline break-all"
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

      {/* Add item form */}
      <form
        onSubmit={handleAddItem}
        className="rounded-2xl border border-stone-200/80 bg-stone-50/75 p-4 space-y-3"
      >
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700">
          <Sparkles className="h-3.5 w-3.5" />
          Add a gift idea
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Label htmlFor="wl-title">Item name *</Label>
            <Input
              id="wl-title"
              maxLength={120}
              placeholder="e.g., Cozy wool socks or Pour-over coffee dripper"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="wl-price">Price hint</Label>
            <Input
              id="wl-price"
              maxLength={40}
              placeholder="e.g., ~$25"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="wl-url">Store link (optional)</Label>
          <Input
            id="wl-url"
            type="url"
            placeholder="https://..."
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="wl-notes">Size, color, or notes (optional)</Label>
          <Textarea
            id="wl-notes"
            rows={2}
            maxLength={500}
            placeholder="e.g., Size M, forest green or navy blue"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
          />
        </div>

        {formError && <Alert tone="danger">{formError}</Alert>}

        <Button type="submit" variant="outline" size="sm">
          <Plus className="h-4 w-4 text-emerald-700" />
          Add to List
        </Button>
      </form>

      {saveFeedback && (
        <Alert tone={saveFeedback.tone} className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{saveFeedback.text}</span>
        </Alert>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
        <p className="text-xs text-stone-500">
          {dirty
            ? 'You have unsaved wish list changes.'
            : 'Only the person who drew your name can see your wish list.'}
        </p>
        <Button
          size="lg"
          disabled={saving}
          onClick={() => void handleSave(true)}
        >
          <Send className="h-4 w-4" />
          {saving
            ? 'Saving...'
            : drawIsDrawn
              ? 'Save & Notify My Secret Santa'
              : 'Save Wish List'}
        </Button>
      </div>
    </div>
  );
}
