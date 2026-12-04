import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EncryptionService } from '../common/encryption.service';
import { createHmac, timingSafeEqual } from 'crypto';

/**
 * WebhookSignatureService — verifies inbound webhook signatures.
 *
 * Each provider signs its payload differently:
 *   HitPay    — HMAC-SHA256 of raw body, key = HITPAY_WEBHOOK_SALT
 *   Stripe    — Stripe-Signature header with timestamp + HMAC-SHA256
 *   PayMongo  — HMAC-SHA256 of raw body, key = PAYMONGO_WEBHOOK_SECRET
 *   Mock      — HMAC-SHA256 of raw body, key = MOCK_WEBHOOK_SECRET
 *
 * All comparisons use timingSafeEqual to prevent timing attacks.
 */
@Injectable()
export class WebhookSignatureService {
  private readonly logger = new Logger(WebhookSignatureService.name);

  constructor(
    private config: ConfigService,
    private encryption: EncryptionService,
  ) {}

  verify(provider: string, rawBody: string, headers: Record<string, string>): void {
    switch (provider.toLowerCase()) {
      case 'hitpay':    return this.verifyHitPay(rawBody, headers);
      case 'stripe':    return this.verifyStripe(rawBody, headers);
      case 'paymongo':  return this.verifyPayMongo(rawBody, headers);
      case 'mock':      return this.verifyMock(rawBody, headers);
      default:
        this.logger.warn(`Unknown provider ${provider} — skipping signature verification`);
    }
  }

  // ── HitPay ────────────────────────────────────────────────────────────────────

  private verifyHitPay(rawBody: string, headers: Record<string, string>) {
    const salt      = this.config.get<string>('HITPAY_WEBHOOK_SALT', '');
    const signature = headers['x-hitpay-signature'] ?? '';
    if (!salt) return; // not configured — skip in dev

    const expected = createHmac('sha256', salt).update(rawBody).digest('hex');
    if (!this.safeCompare(expected, signature)) {
      throw new UnauthorizedException('Invalid HitPay webhook signature');
    }
  }

  // ── Stripe ────────────────────────────────────────────────────────────────────
  // Stripe uses: "t=<timestamp>,v1=<hmac>" format

  private verifyStripe(rawBody: string, headers: Record<string, string>) {
    const secret    = this.config.get<string>('STRIPE_WEBHOOK_SECRET', '');
    const sigHeader = headers['stripe-signature'] ?? '';
    if (!secret) return;

    const parts     = Object.fromEntries(sigHeader.split(',').map((p) => p.split('=')));
    const timestamp = parts['t'];
    const v1        = parts['v1'];
    if (!timestamp || !v1) throw new UnauthorizedException('Missing Stripe signature components');

    // Reject webhooks older than 5 minutes
    const age = Math.abs(Date.now() / 1000 - parseInt(timestamp, 10));
    if (age > 300) throw new UnauthorizedException('Stripe webhook timestamp too old');

    const payload  = `${timestamp}.${rawBody}`;
    const expected = createHmac('sha256', secret).update(payload).digest('hex');
    if (!this.safeCompare(expected, v1)) {
      throw new UnauthorizedException('Invalid Stripe webhook signature');
    }
  }

  // ── PayMongo ──────────────────────────────────────────────────────────────────

  private verifyPayMongo(rawBody: string, headers: Record<string, string>) {
    const secret    = this.config.get<string>('PAYMONGO_WEBHOOK_SECRET', '');
    const signature = headers['paymongo-signature'] ?? '';
    if (!secret) return;

    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    if (!this.safeCompare(expected, signature)) {
      throw new UnauthorizedException('Invalid PayMongo webhook signature');
    }
  }

  // ── Mock (dev/test) ───────────────────────────────────────────────────────────

  private verifyMock(rawBody: string, headers: Record<string, string>) {
    const secret    = this.config.get<string>('MOCK_WEBHOOK_SECRET', '');
    const signature = headers['x-mock-signature'] ?? '';
    if (!secret || !signature) return; // optional in dev

    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    if (!this.safeCompare(expected, signature)) {
      throw new UnauthorizedException('Invalid mock webhook signature');
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────────

  private safeCompare(a: string, b: string): boolean {
    try {
      const bufA = Buffer.from(a, 'hex');
      const bufB = Buffer.from(b, 'hex');
      if (bufA.length !== bufB.length) return false;
      return timingSafeEqual(bufA, bufB);
    } catch {
      return false;
    }
  }
}
