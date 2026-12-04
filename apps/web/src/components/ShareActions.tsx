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

  const hasEmailButton = Boolean(participant.email);

  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:w-[236px] shrink-0">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1b4332] px-3 text-xs font-semibold text-[#fffdf9] shadow-[0_2px_0_rgba(12,35,25,0.28)] transition-colors hover:bg-[#143326] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332] focus-visible:ring-offset-2 ${
          hasEmailButton ? '' : 'col-span-2'
        }`}
      >
        <MessageCircle className="h-3.5 w-3.5 text-[#f4c430]" aria-hidden="true" />
        {t.share.whatsapp}
      </a>

      {hasEmailButton &&
        (emailEnabled && onSendEmail ? (
          <Button
            size="sm"
            variant="outline"
            disabled={sendingEmail}
            onClick={() => onSendEmail(participant.id)}
            className="h-9 w-full whitespace-nowrap px-3"
          >
            <Mail className="h-3.5 w-3.5 text-[#1b4332]" aria-hidden="true" />
            {sendingEmail ? t.share.sending : t.share.email}
          </Button>
        ) : (
          <a
            href={mailtoUrl}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-300 bg-[#fffdf9] px-3 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332] focus-visible:ring-offset-2"
          >
            <Mail className="h-3.5 w-3.5 text-[#1b4332]" aria-hidden="true" />
            {t.share.email}
          </a>
        ))}

      <a
        href={smsUrl}
        className="inline-flex h-9 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-300 bg-[#fffdf9] px-3 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332] focus-visible:ring-offset-2"
      >
        <MessageSquare className="h-3.5 w-3.5 text-[#1b4332]" aria-hidden="true" />
        {t.share.sms}
      </a>

      <Button
        size="sm"
        variant="outline"
        onClick={handleCopy}
        className="h-9 w-full whitespace-nowrap px-3"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-[#1b4332]" aria-hidden="true" />
            {t.share.copied}
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
            {t.share.copyLink}
          </>
        )}
      </Button>
    </div>
  );
}
