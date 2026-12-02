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
  const [copied, setCopied] = useState(false);

  const magicUrl = `${window.location.origin}/p/${participant.inviteToken}`;
  const whatsappUrl = buildWhatsAppInviteUrl({
    phone: participant.phone,
    participantName: participant.name,
    drawName,
    magicUrl,
  });
  const smsUrl = buildSmsInviteUrl({
    phone: participant.phone,
    participantName: participant.name,
    drawName,
    magicUrl,
  });

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(magicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this private link:', magicUrl);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-8.5 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#16a34a] to-[#059669] px-3 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 transition-all hover:from-[#15803d] hover:to-[#047857]"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        WhatsApp
      </a>

      <a
        href={smsUrl}
        className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-stone-200/90 bg-white/90 px-3 text-xs font-semibold text-stone-800 shadow-2xs transition-colors hover:bg-white hover:border-stone-300"
      >
        <MessageSquare className="h-3.5 w-3.5 text-sky-600" />
        SMS
      </a>

      <Button size="sm" variant="outline" onClick={handleCopy}>
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-700" />
            Copied
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 text-stone-500" />
            Copy Link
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
          <Mail className="h-3.5 w-3.5 text-rose-600" />
          {sendingEmail ? 'Sending...' : 'Email'}
        </Button>
      )}
    </div>
  );
}
