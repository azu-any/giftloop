import { MAX_WISHLIST_ITEMS } from '@onlinedraw/shared';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ExternalLink,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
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

  // New-item form state
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  // Inline item edit state
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<DraftItem | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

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
    setEditingIdx(null);
    setEditDraft(null);
    setEditError(null);
    setDirty(false);
  }, [initialItems]);

  function validateItemFields(raw: {
    id?: string;
    title: string;
    url: string;
    priceHint: string;
    notes: string;
  }): { ok: true; item: DraftItem } | { ok: false; error: string } {
    const title = raw.title.trim();
    if (!title) {
      return { ok: false, error: t.wishlist.errNoTitle };
    }

    const url = raw.url.trim();
    if (url) {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return { ok: false, error: t.wishlist.errBadProto };
        }
      } catch {
        return { ok: false, error: t.wishlist.errBadUrl };
      }
    }

    return {
      ok: true,
      item: {
        id: raw.id,
        title,
        url,
        priceHint: raw.priceHint.trim(),
        notes: raw.notes.trim(),
      },
    };
  }

  function validateDraftItem(): DraftItem | null {
    const res = validateItemFields({
      title: newTitle,
      url: newUrl,
      priceHint: newPrice,
      notes: newNotes,
    });
    if (!res.ok) {
      setFormError(res.error);
      return null;
    }

    if (items.length >= MAX_WISHLIST_ITEMS) {
      setFormError(
        formatTemplate(t.wishlist.errMaxItems, { max: MAX_WISHLIST_ITEMS }),
      );
      return null;
    }

    return res.item;
  }

  function clearDraftInputs() {
    setNewTitle('');
    setNewUrl('');
    setNewPrice('');
    setNewNotes('');
  }

  function handleAddItem(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const draft = validateDraftItem();
    if (!draft) return;

    setItems((prev) => [...prev, draft]);
    clearDraftInputs();
    setDirty(true);
  }

  function startEditing(idx: number) {
    const target = items[idx];
    if (!target) return;
    setEditingIdx(idx);
    setEditDraft({ ...target });
    setEditError(null);
  }

  function cancelEditing() {
    setEditingIdx(null);
    setEditDraft(null);
    setEditError(null);
  }

  function commitInlineEdit(sourceItems: DraftItem[] = items): DraftItem[] | null {
    if (editingIdx === null || !editDraft) return sourceItems;
    const res = validateItemFields(editDraft);
    if (!res.ok) {
      setEditError(res.error);
      return null;
    }
    const updated = sourceItems.map((it, i) => (i === editingIdx ? res.item : it));
    setItems(updated);
    setEditingIdx(null);
    setEditDraft(null);
    setEditError(null);
    setDirty(true);
    return updated;
  }

  function removeItem(idx: number) {
    if (editingIdx === idx) {
      cancelEditing();
    } else if (editingIdx !== null && idx < editingIdx) {
      setEditingIdx(editingIdx - 1);
    }
    setItems((prev) => prev.filter((_, i) => i !== idx));
    setDirty(true);
  }

  function moveItem(idx: number, direction: -1 | 1) {
    const target = idx + direction;
    if (target < 0 || target >= items.length) return;
    if (editingIdx === idx) setEditingIdx(target);
    else if (editingIdx === target) setEditingIdx(idx);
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
    setFormError(null);
    setEditError(null);

    let itemsToSave = items;

    // Commit any active inline edit automatically when Save is clicked
    if (editingIdx !== null && editDraft) {
      const committed = commitInlineEdit(itemsToSave);
      if (!committed) return;
      itemsToSave = committed;
    }

    // If someone typed an item and hit Save directly without clicking Add to List first,
    // automatically include it so nothing gets lost
    if (newTitle.trim()) {
      const pendingDraft = validateDraftItem();
      if (!pendingDraft) return;
      itemsToSave = [...itemsToSave, pendingDraft];
      setItems(itemsToSave);
      clearDraftInputs();
    }

    if (itemsToSave.length === 0 && initialItems.length === 0) {
      setFormError(t.wishlist.errEmptySave);
      return;
    }

    await onSave(
      itemsToSave.map((item) => ({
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
          {items.map((item, idx) => {
            const isEditing = editingIdx === idx && editDraft !== null;

            if (isEditing) {
              return (
                <li
                  key={item.id ?? `edit-${idx}`}
                  className="rounded-xl border border-[#1b4332]/40 bg-[#faf6ee] p-3.5 space-y-2.5"
                >
                  <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                    <div className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
                      <Label htmlFor={`edit-title-${idx}`}>
                        {t.wishlist.itemNameLabel}
                      </Label>
                      <Input
                        id={`edit-title-${idx}`}
                        maxLength={120}
                        value={editDraft.title}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, title: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor={`edit-price-${idx}`}>
                        {t.wishlist.priceLabel}
                      </Label>
                      <Input
                        id={`edit-price-${idx}`}
                        maxLength={40}
                        value={editDraft.priceHint}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, priceHint: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor={`edit-url-${idx}`}>{t.wishlist.urlLabel}</Label>
                    <Input
                      id={`edit-url-${idx}`}
                      type="url"
                      placeholder="https://..."
                      value={editDraft.url}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, url: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <Label htmlFor={`edit-notes-${idx}`}>{t.wishlist.notesLabel}</Label>
                    <Textarea
                      id={`edit-notes-${idx}`}
                      rows={2}
                      maxLength={500}
                      value={editDraft.notes}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, notes: e.target.value })
                      }
                    />
                  </div>

                  {editError && <Alert tone="danger">{editError}</Alert>}

                  <div className="flex justify-end gap-2 pt-1">
                    <Button size="sm" variant="outline" onClick={cancelEditing}>
                      <X className="h-3.5 w-3.5" />
                      {t.wishlist.cancelEdit}
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => commitInlineEdit()}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t.wishlist.doneEditing}
                    </Button>
                  </div>
                </li>
              );
            }

            return (
              <li
                key={item.id ?? `${item.title}-${idx}`}
                className="rounded-xl border border-stone-200 bg-white p-3.5 space-y-2 transition-colors hover:border-stone-300"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="font-bold text-stone-900 text-sm">
                      {item.title}
                    </span>
                    {item.priceHint && (
                      <Badge tone="warning">{item.priceHint}</Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={item.url}
                        aria-label={t.participant.openStoreLink}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#1b4332] hover:bg-[#f4ede1] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                    <button
                      type="button"
                      aria-label={`${t.wishlist.editItem}: ${item.title}`}
                      onClick={() => startEditing(idx)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 hover:text-[#1b4332] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={t.a11y.moveUp}
                      onClick={() => moveItem(idx, -1)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-30 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      aria-label={t.a11y.moveDown}
                      onClick={() => moveItem(idx, 1)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-30 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={formatTemplate(t.a11y.removeItem, {
                        name: item.title,
                      })}
                      onClick={() => removeItem(idx)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-600 hover:bg-rose-100 hover:text-rose-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {item.notes && (
                  <p className="w-full text-xs leading-relaxed text-stone-600">
                    {item.notes}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form
        onSubmit={handleAddItem}
        className="rounded-xl border border-stone-200 bg-[#faf6ee] p-4 space-y-3"
      >
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#b93824]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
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

        <Button type="submit" variant="secondary" size="lg" className="w-full">
          <Plus className="h-4.5 w-4.5" />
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
          disabled={
            saving ||
            (items.length === 0 && !newTitle.trim() && initialItems.length === 0)
          }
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
