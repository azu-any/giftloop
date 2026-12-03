export type SupportedLocale = 'en' | 'es';

export interface InviteMessageParams {
  participantName: string;
  drawName: string;
  magicUrl: string;
  locale?: SupportedLocale;
}

export interface ShareLinkParams extends InviteMessageParams {
  phone?: string | null;
}

export interface EmailShareLinkParams extends InviteMessageParams {
  email?: string | null;
}

export interface AdminSelfShareParams {
  drawName: string;
  adminUrl: string;
  adminToken: string;
  locale?: SupportedLocale;
}

/** Strips everything except digits for wa.me links. */
export function normalizePhoneForWhatsApp(phone?: string | null): string {
  if (!phone) return '';
  return phone.replace(/\D/g, '');
}

/** Keeps an optional leading '+' and digits for sms: URIs. */
export function normalizePhoneForSms(phone?: string | null): string {
  if (!phone) return '';
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Builds the invite message sent to a participant.
 * Never includes the recipient's drawn match name so the organizer remains blind.
 */
export function buildParticipantInviteMessage(params: InviteMessageParams): string {
  if (params.locale === 'es') {
    return `¡Hola ${params.participantName}! Entra a nuestro intercambio "${params.drawName}" para descubrir a quién le vas a regalar y agregar tu lista de deseos: ${params.magicUrl}`;
  }
  return `Hi ${params.participantName}! Join our "${params.drawName}" gift exchange to reveal who you got and add your wish list: ${params.magicUrl}`;
}

export function buildWhatsAppInviteUrl(params: ShareLinkParams): string {
  const digits = normalizePhoneForWhatsApp(params.phone);
  const text = encodeURIComponent(buildParticipantInviteMessage(params));
  return digits
    ? `https://wa.me/${digits}?text=${text}`
    : `https://wa.me/?text=${text}`;
}

export function buildSmsInviteUrl(params: ShareLinkParams): string {
  const phone = normalizePhoneForSms(params.phone);
  const body = encodeURIComponent(buildParticipantInviteMessage(params));
  return phone ? `sms:${phone}?body=${body}` : `sms:?body=${body}`;
}

export function buildMailtoInviteUrl(params: EmailShareLinkParams): string {
  const email = params.email?.trim() ?? '';
  const subject = encodeURIComponent(
    params.locale === 'es'
      ? `Tu enlace para "${params.drawName}" está listo`
      : `Your match for "${params.drawName}" is ready!`,
  );
  const body = encodeURIComponent(buildParticipantInviteMessage(params));
  return `mailto:${encodeURIComponent(email)}?subject=${subject}&body=${body}`;
}

export function buildAdminSelfWhatsAppUrl(params: AdminSelfShareParams): string {
  const raw =
    params.locale === 'es'
      ? `Enlace de administrador para "${params.drawName}" (¡guárdalo en privado!):\n${params.adminUrl}\nCódigo de administrador: ${params.adminToken}`
      : `Admin link for "${params.drawName}" (keep private!):\n${params.adminUrl}\nAdmin Code: ${params.adminToken}`;
  return `https://wa.me/?text=${encodeURIComponent(raw)}`;
}

/**
 * Extracts a raw admin token from either a bare code or a pasted /manage/<token> URL.
 */
export function extractAdminToken(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const manageMatch = trimmed.match(/\/manage\/([A-Za-z0-9_-]+)/);
  if (manageMatch?.[1]) {
    return manageMatch[1];
  }

  if (/^[A-Za-z0-9_-]{16,128}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}
