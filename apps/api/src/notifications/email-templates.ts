import {
  buildParticipantInviteMessage,
  type SupportedLocale,
} from '@onlinedraw/shared';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface StationeryLayoutParams {
  eyebrow: string;
  headline: string;
  greeting: string;
  bodyLines: string[];
  details?: Array<{ label: string; value: string }>;
  ctaLabel: string;
  ctaUrl: string;
  fallbackLabel: string;
  footerNote: string;
}

function renderStationeryEmail(params: StationeryLayoutParams): string {
  const detailsHtml =
    params.details && params.details.length > 0
      ? `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 20px 0; background-color: #f4ede1; border-radius: 12px;">
          <tr>
            <td style="padding: 14px 18px; font-size: 13px; line-height: 1.6; color: #44403c;">
              ${params.details
                .map(
                  (d) =>
                    `<div style="margin: 2px 0;"><strong style="color: #1b4332;">${escapeHtml(d.label)}:</strong> ${escapeHtml(d.value)}</div>`,
                )
                .join('')}
            </td>
          </tr>
        </table>
      `
      : '';

  const bodyHtml = params.bodyLines
    .map(
      (line) =>
        `<p style="margin: 0 0 14px 0; font-size: 15px; line-height: 1.6; color: #44403c;">${line}</p>`,
    )
    .join('');

  const safeUrl = escapeHtml(params.ctaUrl);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(params.headline)}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #faf5ec; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1c1917;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #faf5ec; padding: 32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 540px; background-color: #fffdf9; border: 1px solid #e6dfd5; border-radius: 18px; overflow: hidden;">
            <!-- Header -->
            <tr>
              <td style="padding: 22px 28px; border-bottom: 1px dashed #e2dbd0;">
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="width: 32px; height: 32px; background-color: #1b4332; border-radius: 9px; text-align: center; vertical-align: middle; color: #f4c430; font-size: 16px; font-weight: 700;">
                      &#127873;
                    </td>
                    <td style="padding-left: 10px; font-family: Georgia, 'Times New Roman', serif; font-size: 20px; font-weight: 700; color: #1c1917; letter-spacing: -0.02em;">
                      GiftLoop
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Main Content -->
            <tr>
              <td style="padding: 28px 28px 24px 28px;">
                <p style="margin: 0 0 8px 0; font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #d94832;">
                  ${escapeHtml(params.eyebrow)}
                </p>
                <h1 style="margin: 0 0 18px 0; font-family: Georgia, 'Times New Roman', serif; font-size: 26px; line-height: 1.22; font-weight: 700; color: #1c1917;">
                  ${escapeHtml(params.headline)}
                </h1>
                <p style="margin: 0 0 14px 0; font-size: 15px; line-height: 1.6; color: #1c1917; font-weight: 600;">
                  ${escapeHtml(params.greeting)}
                </p>
                ${bodyHtml}
                ${detailsHtml}

                <!-- CTA Button -->
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 26px 0 22px 0;">
                  <tr>
                    <td align="center" style="background-color: #1b4332; border-radius: 12px;">
                      <a href="${safeUrl}" target="_blank" style="display: inline-block; padding: 14px 26px; font-size: 15px; font-weight: 600; color: #fffdf9; text-decoration: none; border-radius: 12px;">
                        ${escapeHtml(params.ctaLabel)}
                      </a>
                    </td>
                  </tr>
                </table>

                <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #78716c; word-break: break-all;">
                  ${escapeHtml(params.fallbackLabel)}<br />
                  <a href="${safeUrl}" style="color: #1b4332; text-decoration: underline;">${safeUrl}</a>
                </p>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="padding: 16px 28px; background-color: #faf6ee; border-top: 1px dashed #e2dbd0; font-size: 12px; line-height: 1.5; color: #78716c;">
                ${escapeHtml(params.footerNote)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function renderInviteEmail(params: {
  participantName: string;
  drawName: string;
  magicUrl: string;
  budget?: string | null;
  eventDate?: string | null;
  locale?: SupportedLocale;
}): { subject: string; text: string; html: string } {
  const isEs = params.locale === 'es';
  const details: Array<{ label: string; value: string }> = [];
  if (params.budget) {
    details.push({
      label: isEs ? 'Presupuesto' : 'Budget',
      value: params.budget,
    });
  }
  if (params.eventDate) {
    details.push({
      label: isEs ? 'Fecha del intercambio' : 'Exchange date',
      value: params.eventDate,
    });
  }

  const subject = isEs
    ? `Tu enlace para "${params.drawName}" está listo`
    : `Your match for "${params.drawName}" is ready`;

  const text = buildParticipantInviteMessage({
    participantName: params.participantName,
    drawName: params.drawName,
    magicUrl: params.magicUrl,
    locale: params.locale,
  });

  const html = renderStationeryEmail({
    eyebrow: isEs ? 'Invitación al intercambio' : 'Gift Exchange Invitation',
    headline: params.drawName,
    greeting: isEs
      ? `¡Hola ${params.participantName}!`
      : `Hi ${params.participantName},`,
    bodyLines: isEs
      ? [
          'El sorteo ya se realizó. Abre tu enlace privado para raspar tu tarjeta, descubrir a quién le vas a regalar y agregar tu lista de deseos.',
        ]
      : [
          'Names have been drawn. Open your private link to scratch off your card, reveal who you are buying a gift for, and add your own wish list.',
        ],
    details,
    ctaLabel: isEs ? 'Descubrir mi persona' : 'Reveal My Match',
    ctaUrl: params.magicUrl,
    fallbackLabel: isEs
      ? 'Si el botón no funciona, copia y pega este enlace en tu navegador:'
      : 'If the button does not work, copy and paste this link into your browser:',
    footerNote: isEs
      ? 'Este enlace es privado y único para ti. No lo compartas con los demás participantes.'
      : 'This private link belongs only to you. Please keep it secret from the rest of the group.',
  });

  return { subject, text, html };
}

export function renderWishlistUpdateEmail(params: {
  giverName: string;
  recipientName: string;
  drawName: string;
  giverUrl: string;
  locale?: SupportedLocale;
}): { subject: string; text: string; html: string } {
  const isEs = params.locale === 'es';
  const safeRecipient = escapeHtml(params.recipientName);

  const subject = isEs
    ? `${params.recipientName} actualizó su lista de deseos en "${params.drawName}"`
    : `${params.recipientName} updated their wish list for "${params.drawName}"`;

  const text = isEs
    ? `¡Hola ${params.giverName}! ${params.recipientName} acaba de actualizar su lista de deseos para "${params.drawName}". Mira sus ideas aquí: ${params.giverUrl}`
    : `Hi ${params.giverName}, ${params.recipientName} just updated their wish list for "${params.drawName}". View their gift ideas here: ${params.giverUrl}`;

  const html = renderStationeryEmail({
    eyebrow: isEs ? 'Lista de deseos actualizada' : 'Wish List Update',
    headline: params.drawName,
    greeting: isEs ? `¡Hola ${params.giverName}!` : `Hi ${params.giverName},`,
    bodyLines: isEs
      ? [
          `<strong style="color: #1c1917;">${safeRecipient}</strong> acaba de actualizar su lista de deseos. Entra a tu enlace privado para ver sus ideas de regalo.`,
        ]
      : [
          `<strong style="color: #1c1917;">${safeRecipient}</strong> just updated their wish list. Open your private link to check out their gift ideas.`,
        ],
    ctaLabel: isEs ? 'Ver lista de deseos' : 'View Wish List',
    ctaUrl: params.giverUrl,
    fallbackLabel: isEs
      ? 'Si el botón no funciona, copia y pega este enlace en tu navegador:'
      : 'If the button does not work, copy and paste this link into your browser:',
    footerNote: isEs
      ? 'Este aviso se envió de forma anónima a través de GiftLoop.'
      : 'This reminder was sent anonymously via GiftLoop.',
  });

  return { subject, text, html };
}

export function renderQaNotificationEmail(params: {
  targetName: string;
  drawName: string;
  targetUrl: string;
  senderRole: 'santa' | 'recipient';
  recipientName: string;
  messageBody: string;
  locale?: SupportedLocale;
}): { subject: string; text: string; html: string } {
  const isEs = params.locale === 'es';
  const fromSanta = params.senderRole === 'santa';
  const safeBody = escapeHtml(params.messageBody);
  const safeRecipient = escapeHtml(params.recipientName);

  const subject = fromSanta
    ? isEs
      ? `Tu Amigo Secreto te hizo una pregunta en "${params.drawName}"`
      : `Your Secret Santa asked you a question for "${params.drawName}"`
    : isEs
      ? `${params.recipientName} respondió a tu pregunta en "${params.drawName}"`
      : `${params.recipientName} replied to your question for "${params.drawName}"`;

  const text = fromSanta
    ? isEs
      ? `¡Hola ${params.targetName}! Tu Amigo Secreto te envió una pregunta anónima en "${params.drawName}": "${params.messageBody}" — Responde aquí: ${params.targetUrl}`
      : `Hi ${params.targetName}, your Secret Santa asked you an anonymous question for "${params.drawName}": "${params.messageBody}" — Reply here: ${params.targetUrl}`
    : isEs
      ? `¡Hola ${params.targetName}! ${params.recipientName} respondió a tu pregunta anónima en "${params.drawName}": "${params.messageBody}" — Ver conversación: ${params.targetUrl}`
      : `Hi ${params.targetName}, ${params.recipientName} replied to your anonymous question for "${params.drawName}": "${params.messageBody}" — View thread: ${params.targetUrl}`;

  const html = renderStationeryEmail({
    eyebrow: isEs ? 'Pregunta anónima' : 'Anonymous Q&A',
    headline: params.drawName,
    greeting: isEs ? `¡Hola ${params.targetName}!` : `Hi ${params.targetName},`,
    bodyLines: fromSanta
      ? isEs
        ? [
            'Tu <strong>Amigo Secreto</strong> te envió una pregunta anónima:',
            `<span style="display:block; padding: 12px 16px; background: #f4ede1; border-radius: 10px; color: #1c1917; font-style: italic;">“${safeBody}”</span>`,
          ]
        : [
            'Your <strong>Secret Santa</strong> sent you an anonymous question:',
            `<span style="display:block; padding: 12px 16px; background: #f4ede1; border-radius: 10px; color: #1c1917; font-style: italic;">“${safeBody}”</span>`,
          ]
      : isEs
        ? [
            `<strong>${safeRecipient}</strong> respondió a tu pregunta anónima:`,
            `<span style="display:block; padding: 12px 16px; background: #f4ede1; border-radius: 10px; color: #1c1917; font-style: italic;">“${safeBody}”</span>`,
          ]
        : [
            `<strong>${safeRecipient}</strong> replied to your anonymous question:`,
            `<span style="display:block; padding: 12px 16px; background: #f4ede1; border-radius: 10px; color: #1c1917; font-style: italic;">“${safeBody}”</span>`,
          ],
    ctaLabel: fromSanta
      ? isEs
        ? 'Responder de forma anónima'
        : 'Reply Anonymously'
      : isEs
        ? 'Ver respuesta'
        : 'View Reply',
    ctaUrl: params.targetUrl,
    fallbackLabel: isEs
      ? 'Si el botón no funciona, copia y pega este enlace en tu navegador:'
      : 'If the button does not work, copy and paste this link into your browser:',
    footerNote: isEs
      ? 'Este mensaje se envió de forma anónima a través de GiftLoop.'
      : 'This message was sent anonymously via GiftLoop.',
  });

  return { subject, text, html };
}
