import type { QaSenderRole } from '@onlinedraw/shared';
import { MessageSquare, Send } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
} from '@/components/ui';
import type { QaMessage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatTimestamp } from '@/lib/utils';

interface QaThreadCardProps {
  title: string;
  subtitle: string;
  iconTone?: 'pine' | 'vermilion';
  messages: QaMessage[];
  selfRole: QaSenderRole;
  selfLabel: string;
  otherLabel: string;
  emptyMessage: string;
  inputId: string;
  inputLabel: string;
  placeholder: string;
  sendLabel: string;
  sendingLabel: string;
  hiddenNotice?: string;
  disabled?: boolean;
  onSend: (
    body: string,
  ) => Promise<{ tone: 'success' | 'warning' | 'danger'; text: string } | null>;
}

export function QaThreadCard({
  title,
  subtitle,
  iconTone = 'pine',
  messages,
  selfRole,
  selfLabel,
  otherLabel,
  emptyMessage,
  inputId,
  inputLabel,
  placeholder,
  sendLabel,
  sendingLabel,
  hiddenNotice,
  disabled = false,
  onSend,
}: QaThreadCardProps) {
  const { locale } = useI18n();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending || disabled) return;

    setSending(true);
    setFeedback(null);
    try {
      const result = await onSend(trimmed);
      setDraft('');
      if (result) {
        setFeedback(result);
      }
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Could not send message.',
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <Card>
      <CardHeader className="border-b border-dashed border-stone-200 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                iconTone === 'vermilion'
                  ? 'bg-[#b93824] text-white'
                  : 'bg-[#1b4332] text-[#f4c430]'
              }`}
              aria-hidden="true"
            >
              <MessageSquare className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-stone-900">
                {title}
              </h2>
              <p className="text-xs text-stone-600">{subtitle}</p>
            </div>
          </div>
          {!hiddenNotice && messages.length > 0 && (
            <Badge tone="neutral" className="shrink-0">
              {messages.length}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {hiddenNotice ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-[#faf6ee] p-6 text-center text-sm text-stone-600">
            {hiddenNotice}
          </div>
        ) : (
          <>
            <div
              role="log"
              aria-live="polite"
              aria-relevant="additions"
              className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5"
            >
              {messages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-[#faf6ee] px-4 py-5 text-center text-xs leading-relaxed text-stone-600">
                  {emptyMessage}
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderRole === selfRole;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          isMine
                            ? 'rounded-br-md bg-[#1b4332] text-[#fffdf9]'
                            : 'rounded-bl-md border border-stone-200 bg-[#f4ede1] text-stone-900'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-3 text-[11px] font-semibold">
                          <span
                            className={
                              isMine ? 'text-[#f4c430]' : 'text-[#1b4332]'
                            }
                          >
                            {isMine ? selfLabel : otherLabel}
                          </span>
                          <span
                            className={
                              isMine ? 'text-emerald-100/85' : 'text-stone-600'
                            }
                          >
                            {formatTimestamp(msg.createdAt, locale)}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {feedback && <Alert tone={feedback.tone}>{feedback.text}</Alert>}

            <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor={inputId} className="sr-only">
                {inputLabel}
              </label>
              <Input
                id={inputId}
                maxLength={500}
                disabled={sending || disabled}
                placeholder={placeholder}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="flex-1"
              />
              <Button
                type="submit"
                size="md"
                disabled={sending || disabled || draft.trim().length === 0}
                className="shrink-0"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {sending ? sendingLabel : sendLabel}
              </Button>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
