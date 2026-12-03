import type {
  CreateDrawInput,
  CreateParticipantInput,
  DrawStatus,
  PushSubscriptionInput,
  SaveWishlistInput,
  UpdateDrawInput,
  UpdateParticipantInput,
} from '@onlinedraw/shared';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  };

  if (!res.ok) {
    throw new ApiError(
      res.status,
      data.error ?? `Request failed (${res.status})`,
      data.code,
    );
  }

  return data as T;
}

export interface AdminDraw {
  id: string;
  name: string;
  budget: string | null;
  eventDate: string | null;
  notes: string | null;
  status: DrawStatus;
  drawnAt: number | null;
  emergencyRevealedAt: number | null;
  expiresAt: number;
  createdAt: number;
  hasPasscode: boolean;
}

export interface AdminParticipant {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  inviteToken: string;
  viewedAt: number | null;
  wishlistUpdatedAt: number | null;
  createdAt: number;
}

export type ManageDrawResponse =
  | {
      locked: true;
      draw: {
        id: string;
        name: string;
        status: DrawStatus;
        expiresAt: number;
        hasPasscode: true;
      };
    }
  | {
      locked: false;
      draw: AdminDraw;
      participants: AdminParticipant[];
      capabilities: {
        email: boolean;
        webPush: boolean;
      };
    };

export interface WishlistItem {
  id: string;
  title: string;
  url: string | null;
  priceHint: string | null;
  notes: string | null;
  sortOrder: number;
}

export interface MatchDetails {
  name: string;
  wishlistUpdatedAt: number | null;
  wishlistItems: WishlistItem[];
}

export interface ParticipantViewResponse {
  draw: {
    id: string;
    name: string;
    budget: string | null;
    eventDate: string | null;
    notes: string | null;
    status: DrawStatus;
    expiresAt: number;
  };
  self: {
    id: string;
    name: string;
    viewedAt: number | null;
    wishlistUpdatedAt: number | null;
    wishlistItems: WishlistItem[];
  };
  hasMatch: boolean;
  match: MatchDetails | null;
  isPushSubscribed: boolean;
  capabilities: {
    webPush: boolean;
  };
}

export const api = {
  createDraw(input: CreateDrawInput) {
    return apiFetch<{
      drawId: string;
      adminToken: string;
      expiresAt: number;
      hasPasscode: boolean;
    }>('/api/draws', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getManageDraw(adminToken: string) {
    return apiFetch<ManageDrawResponse>(
      `/api/manage/${encodeURIComponent(adminToken)}`,
    );
  },

  unlockDraw(adminToken: string, passcode: string) {
    return apiFetch<{ unlocked: true }>(
      `/api/manage/${encodeURIComponent(adminToken)}/unlock`,
      {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      },
    );
  },

  updateDraw(adminToken: string, input: UpdateDrawInput) {
    return apiFetch<{ draw: AdminDraw }>(
      `/api/manage/${encodeURIComponent(adminToken)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },

  addParticipant(adminToken: string, input: CreateParticipantInput) {
    return apiFetch<{ participant: AdminParticipant }>(
      `/api/manage/${encodeURIComponent(adminToken)}/participants`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  updateParticipant(
    adminToken: string,
    participantId: string,
    input: UpdateParticipantInput,
  ) {
    return apiFetch<{ participant: AdminParticipant }>(
      `/api/manage/${encodeURIComponent(adminToken)}/participants/${encodeURIComponent(participantId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
  },

  deleteParticipant(adminToken: string, participantId: string) {
    return apiFetch<{ deleted: true }>(
      `/api/manage/${encodeURIComponent(adminToken)}/participants/${encodeURIComponent(participantId)}`,
      {
        method: 'DELETE',
      },
    );
  },

  runDraw(adminToken: string) {
    return apiFetch<{
      status: 'drawn';
      drawnAt: number;
      participantCount: number;
    }>(`/api/manage/${encodeURIComponent(adminToken)}/draw`, {
      method: 'POST',
    });
  },

  sendInviteEmails(
    adminToken: string,
    options?: { participantId?: string; locale?: 'en' | 'es' },
  ) {
    return apiFetch<{ sent: number; skipped: number; failed: number }>(
      `/api/manage/${encodeURIComponent(adminToken)}/send-emails`,
      {
        method: 'POST',
        body: options ? JSON.stringify(options) : undefined,
      },
    );
  },

  emergencyReveal(adminToken: string, confirmationPhrase: string) {
    return apiFetch<{
      emergencyRevealedAt: number;
      matches: Array<{
        giverId: string;
        giverName: string;
        recipientId: string | null;
        recipientName: string;
      }>;
    }>(`/api/manage/${encodeURIComponent(adminToken)}/emergency-reveal`, {
      method: 'POST',
      body: JSON.stringify({ confirmationPhrase }),
    });
  },

  resetDraw(adminToken: string, confirmationPhrase: string) {
    return apiFetch<{
      status: 'draft';
      participants: AdminParticipant[];
    }>(`/api/manage/${encodeURIComponent(adminToken)}/reset`, {
      method: 'POST',
      body: JSON.stringify({ confirmationPhrase }),
    });
  },

  getParticipantView(token: string) {
    return apiFetch<ParticipantViewResponse>(
      `/api/p/${encodeURIComponent(token)}`,
    );
  },

  revealMatch(token: string) {
    return apiFetch<{ viewedAt: number; match: MatchDetails }>(
      `/api/p/${encodeURIComponent(token)}/reveal`,
      { method: 'POST' },
    );
  },

  saveWishlist(token: string, input: SaveWishlistInput) {
    return apiFetch<{
      wishlistUpdatedAt: number;
      wishlistItems: WishlistItem[];
      notification: {
        notified: boolean;
        pushSent: number;
        emailSent: boolean;
        skippedCooldown: boolean;
      };
    }>(`/api/p/${encodeURIComponent(token)}/wishlist`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  getVapidPublicKey() {
    return apiFetch<{ publicKey: string | null }>('/api/push/vapid-public-key');
  },

  subscribePush(token: string, subscription: PushSubscriptionInput) {
    return apiFetch<{ subscribed: true }>(
      `/api/p/${encodeURIComponent(token)}/push-subscribe`,
      {
        method: 'POST',
        body: JSON.stringify(subscription),
      },
    );
  },

  unsubscribePush(token: string, endpoint?: string) {
    return apiFetch<{ subscribed: false }>(
      `/api/p/${encodeURIComponent(token)}/push-subscribe`,
      {
        method: 'DELETE',
        body: endpoint ? JSON.stringify({ endpoint }) : undefined,
      },
    );
  },
};
