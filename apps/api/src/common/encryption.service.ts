import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv, createDecipheriv,
  randomBytes, createHmac, timingSafeEqual,
} from 'crypto';

const ALGO      = 'aes-256-gcm';
const IV_BYTES  = 12;   // 96-bit IV — recommended for GCM
const TAG_BYTES = 16;   // 128-bit auth tag
const VERSION   = 'v1'; // prefix for future key rotation

/**
 * EncryptionService — AES-256-GCM field-level encryption.
 *
 * Encrypted format (base64-encoded):
 *   version:iv(hex):authTag(hex):ciphertext(hex)
 *
 * Key derivation:
 *   FIELD_ENCRYPTION_KEY env var — 64 hex chars (32 bytes).
 *   If not set in dev, a deterministic dev key is used with a loud warning.
 *
 * Usage:
 *   const encrypted = this.encryption.encrypt(plaintext);
 *   const plain     = this.encryption.decrypt(encrypted);
 *
 * Fields encrypted in production:
 *   MerchantAccount.accountNumber
 *   MerchantAccount.swiftCode
 *   MerchantAccount.gatewayAccountId
 */
@Injectable()
export class EncryptionService implements OnModuleInit {
  private readonly logger = new Logger(EncryptionService.name);
  private key!: Buffer;

  constructor(private config: ConfigService) {}

  onModuleInit() {
    const hex = this.config.get<string>('FIELD_ENCRYPTION_KEY', '');
    if (!hex || hex.length < 64) {
      if (this.config.get('NODE_ENV') === 'production') {
        throw new Error('FIELD_ENCRYPTION_KEY must be set to 64 hex chars in production');
      }
      // Dev fallback — deterministic, never used in prod
      this.logger.warn('FIELD_ENCRYPTION_KEY not set — using insecure dev key. Set it in production!');
      this.key = Buffer.from('bys-dev-encryption-key-32bytes!!'.padEnd(32, '0').slice(0, 32));
    } else {
      this.key = Buffer.from(hex.slice(0, 64), 'hex');
    }
  }

  encrypt(plaintext: string): string {
    if (!plaintext) return plaintext;
    const iv         = randomBytes(IV_BYTES);
    const cipher     = createCipheriv(ALGO, this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag    = cipher.getAuthTag();
    return `${VERSION}:${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext.toString('hex')}`;
  }

  decrypt(encrypted: string): string {
    if (!encrypted) return encrypted;
    // Handle legacy plaintext values (not yet encrypted)
    if (!encrypted.startsWith('v1:')) return encrypted;

    const parts = encrypted.split(':');
    if (parts.length !== 4) throw new Error('Invalid encrypted field format');
    const [, ivHex, tagHex, ctHex] = parts;

    const iv         = Buffer.from(ivHex, 'hex');
    const authTag    = Buffer.from(tagHex, 'hex');
    const ciphertext = Buffer.from(ctHex, 'hex');

    const decipher = createDecipheriv(ALGO, this.key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  }

  /** Returns last 4 chars of decrypted value for display masking */
  mask(encrypted: string): string {
    try {
      const plain = this.decrypt(encrypted);
      return `****${plain.slice(-4)}`;
    } catch {
      return '****';
    }
  }

  /**
   * HMAC-SHA256 for webhook signature verification.
   * Constant-time comparison prevents timing attacks.
   */
  verifyHmac(payload: string, secret: string, signature: string): boolean {
    const expected = createHmac('sha256', secret).update(payload).digest('hex');
    try {
      return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
    } catch {
      return false;
    }
  }
}
