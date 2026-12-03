import {
  buildMailtoInviteUrl,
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
  const mailtoUrl = buildMailtoInviteUrl({
    email: participant.email,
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
    <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-8.5 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1b4332] px-2.5 text-xs font-semibold text-[#fffdf9] shadow-[0_2px_0_rgba(12,35,25,0.28)] transition-colors hover:bg-[#143326]"
      >
        <MessageCircle className="h-3.5 w-3.5 text-[#f4c430]" />
        {t.share.whatsapp}
      </a>

      <a
        href={smsUrl}
        className="inline-flex h-8.5 items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-300 bg-[#fffdf9] px-2.5 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100/80"
      >
        <MessageSquare className="h-3.5 w-3.5 text-[#1b4332]" />
        {t.share.sms}
      </a>

      <Button
        size="sm"
        variant="outline"
        onClick={handleCopy}
        className="whitespace-nowrap px-2.5"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-[#1b4332]" />
            {t.share.copied}
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 text-stone-500" />
            {t.share.copyLink}
          </>
        )}
      </Button>

      {participant.email &&
        (emailEnabled && onSendEmail ? (
          <Button
            size="sm"
            variant="outline"
            disabled={sendingEmail}
            onClick={() => onSendEmail(participant.id)}
            className="whitespace-nowrap px-2.5"
          >
            <Mail className="h-3.5 w-3.5 text-[#1b4332]" />
            {sendingEmail ? t.share.sending : t.share.email}
          </Button>
        ) : (
          <a
            href={mailtoUrl}
            className="inline-flex h-8.5 items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-300 bg-[#fffdf9] px-2.5 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100/80"
          >
            <Mail className="h-3.5 w-3.5 text-[#1b4332]" />
            {t.share.email}
          </a>
        ))}
    </div>
  );
}
