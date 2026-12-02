export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<void>;
}

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface WebPushSubscriptionRecord {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface WebPushPayload {
  title: string;
  body: string;
  url: string;
}

export interface WebPushSendResult {
  ok: boolean;
  status: number;
  expired: boolean;
}

export interface WebPushSender {
  readonly publicKey: string;
  send(
    subscription: Pick<WebPushSubscriptionRecord, 'endpoint' | 'p256dh' | 'auth'>,
    payload: WebPushPayload,
  ): Promise<WebPushSendResult>;
}

export interface WishlistNotifyResult {
  notified: boolean;
  pushSent: number;
  emailSent: boolean;
  skippedCooldown: boolean;
}
