import type { EmailMessage, EmailProvider } from './types.js';

export interface ResendConfig {
  apiKey: string;
  from: string;
  fetchFn?: typeof fetch;
}

export function createResendEmailProvider(config: ResendConfig): EmailProvider {
  const fetchFn = config.fetchFn ?? fetch;

  return {
    name: 'resend',
    async send(message: EmailMessage): Promise<void> {
      const res = await fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: config.from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });

      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new Error(`Resend API error (${res.status}): ${detail}`);
      }
    },
  };
}
