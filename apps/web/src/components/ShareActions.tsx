import {
  buildSmsInviteUrl,
  buildWhatsAppInviteUrl,
} from '@onlinedraw/shared';
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  MessageSquare,
} from 'lucide-react';
import { useState } from 'react';
import type { AdminParticipant } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Button } from './ui';

interface ShareActionsProps {
  participant: AdminParticipant;
  drawName: string;
  emailEnabled: boolean;
  sendingEmail?: boolean;
  onSendEmail?: (participantId: string) => void;
}

export function ShareActions({
  participant,
  drawName,
  emailEnabled,
  sendingEmail = false,
  onSendEmail,
}: ShareActionsProps) {
  const { locale, t } = useI18n();
  const [copied, setCopied] = useState(false);

  const magicUrl = `${window.location.origin}/p/${participant.inviteToken}`;
  const whatsappUrl = buildWhatsAppInviteUrl({
    phone: participant.phone,
    participantName: participant.name,
    drawName,
    magicUrl,
    locale,
  });
  const smsUrl = buildSmsInviteUrl({
    phone: participant.phone,
    participantName: participant.name,
    drawName,
    magicUrl,
    locale,
  });

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(magicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t.manage.copyPrivateLinkPrompt, magicUrl);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[#1c9c4a] px-3 text-xs font-semibold text-white shadow-[0_2px_0_rgba(20,83,45,0.22)] transition-colors hover:bg-[#16823d]"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        {t.share.whatsapp}
      </a>

      <a
        href={smsUrl}
        className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-stone-300 bg-[#fffdf9] px-3 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100/80"
      >
        <MessageSquare className="h-3.5 w-3.5 text-sky-700" />
        {t.share.sms}
      </a>

      <Button size="sm" variant="outline" onClick={handleCopy}>
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-700" />
            {t.share.copied}
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 text-stone-500" />
            {t.share.copyLink}
          </>
        )}
      </Button>

      {emailEnabled && participant.email && onSendEmail && (
        <Button
          size="sm"
          variant="outline"
          disabled={sendingEmail}
          onClick={() => onSendEmail(participant.id)}
        >
          <Mail className="h-3.5 w-3.5 text-[#d94832]" />
          {sendingEmail ? t.share.sending : t.share.email}
        </Button>
      )}
    </div>
  );
}
