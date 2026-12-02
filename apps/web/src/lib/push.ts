import { api } from './api';

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function enableBrowserPush(participantToken: string): Promise<void> {
  if (!isPushSupported()) {
    throw new Error(
      'Push notifications are not supported in this browser. On iOS, add GiftLoop to your Home Screen first.',
    );
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(
      'Notification permission was not granted. Enable notifications in browser settings to receive wish list alerts.',
    );
  }

  const { publicKey } = await api.getVapidPublicKey();
  if (!publicKey) {
    throw new Error('Push notifications are not configured on this server.');
  }

  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('Browser returned an incomplete push subscription.');
  }

  await api.subscribePush(participantToken, {
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
  });
}

export async function disableBrowserPush(participantToken: string): Promise<void> {
  let endpoint: string | undefined;

  if (isPushSupported()) {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js');
    const existing = await registration?.pushManager.getSubscription();
    if (existing) {
      endpoint = existing.endpoint;
      await existing.unsubscribe().catch(() => undefined);
    }
  }

  await api.unsubscribePush(participantToken, endpoint);
}
