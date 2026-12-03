import { describe, expect, it } from 'vitest';
import {
  buildAdminSelfWhatsAppUrl,
  buildMailtoInviteUrl,
  buildSmsInviteUrl,
  buildWhatsAppInviteUrl,
  extractAdminToken,
  normalizePhoneForSms,
  normalizePhoneForWhatsApp,
} from './share-links.js';

describe('share-links helpers', () => {
  it('normalizes phone numbers for WhatsApp and SMS', () => {
    expect(normalizePhoneForWhatsApp('+1 (555) 234-5678')).toBe('15552345678');
    expect(normalizePhoneForSms('+1 (555) 234-5678')).toBe('+15552345678');
    expect(normalizePhoneForSms('555-234-5678')).toBe('5552345678');
    expect(normalizePhoneForWhatsApp(null)).toBe('');
  });

  it('builds wa.me invite URLs with and without phone numbers', () => {
    const withPhone = buildWhatsAppInviteUrl({
      phone: '+52 55 1234 5678',
      participantName: 'Mom',
      drawName: 'Family Xmas',
      magicUrl: 'https://draw.example/p/abc123',
    });
    expect(withPhone.startsWith('https://wa.me/525512345678?text=')).toBe(true);
    expect(decodeURIComponent(withPhone)).toContain('Hi Mom!');
    expect(decodeURIComponent(withPhone)).toContain('https://draw.example/p/abc123');

    const withoutPhone = buildWhatsAppInviteUrl({
      participantName: 'Dad',
      drawName: 'Family Xmas',
      magicUrl: 'https://draw.example/p/def456',
    });
    expect(withoutPhone.startsWith('https://wa.me/?text=')).toBe(true);
  });

  it('builds sms: invite URLs and admin self-share URLs', () => {
    const sms = buildSmsInviteUrl({
      phone: '+1 555 000 1111',
      participantName: 'Alex',
      drawName: 'Holiday',
      magicUrl: 'https://draw.example/p/xyz',
    });
    expect(sms.startsWith('sms:+15550001111?body=')).toBe(true);

    const selfWa = buildAdminSelfWhatsAppUrl({
      drawName: 'Holiday',
      adminUrl: 'https://draw.example/manage/secretToken1234567890',
      adminToken: 'secretToken1234567890',
    });
    expect(selfWa.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(selfWa)).toContain('secretToken1234567890');

    const spanishWa = buildWhatsAppInviteUrl({
      phone: '+52 55 1234 5678',
      participantName: 'Mamá',
      drawName: 'Intercambio',
      magicUrl: 'https://draw.example/p/abc',
      locale: 'es',
    });
    expect(decodeURIComponent(spanishWa)).toContain('¡Hola Mamá!');
    expect(decodeURIComponent(spanishWa)).toContain('lista de deseos');

    const mailto = buildMailtoInviteUrl({
      email: 'mom@example.com',
      participantName: 'Mom',
      drawName: 'Holiday',
      magicUrl: 'https://draw.example/p/xyz',
    });
    expect(mailto.startsWith('mailto:mom%40example.com?subject=')).toBe(true);
    expect(decodeURIComponent(mailto)).toContain('https://draw.example/p/xyz');
  });

  it('extracts admin token from full URL, path, or bare code', () => {
    const token = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-';
    expect(extractAdminToken(`https://app.example/manage/${token}`)).toBe(token);
    expect(extractAdminToken(`  /manage/${token}?foo=bar `)).toBe(token);
    expect(extractAdminToken(`  ${token}  `)).toBe(token);
    expect(extractAdminToken('too-short')).toBeNull();
    expect(extractAdminToken('https://app.example/p/something')).toBeNull();
  });
});
