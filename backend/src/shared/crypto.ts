// AES-256-GCM, same layout as the Go version: base64(nonce[12] | ciphertext | tag[16]).
// Data encrypted by the Go server decrypts here with the same ENCRYPTION_KEY.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

let key: Buffer;

export function initCrypto(secret: string): void {
  const s = secret.trim();
  if (/^[0-9a-fA-F]{64}$/.test(s)) key = Buffer.from(s, 'hex');
  else if (/^[A-Za-z0-9+/]{43}=$/.test(s)) key = Buffer.from(s, 'base64');
  else throw new Error('ENCRYPTION_KEY must be a 64-char hex string or a 44-char base64 string (32 bytes)');
}

export function encrypt(text: string): string {
  if (!text) return '';
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return Buffer.concat([nonce, body, cipher.getAuthTag()]).toString('base64');
}

export function decrypt(encoded: string): string {
  if (!encoded) return '';
  const data = Buffer.from(encoded, 'base64');
  if (data.length < 28) throw new Error('ciphertext too short');
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12), { authTagLength: 16 });
  decipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([decipher.update(data.subarray(12, -16)), decipher.final()]).toString('utf8');
}
