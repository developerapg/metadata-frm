/**
 * AES-256-GCM encryption for connection passwords at rest.
 * Format on disk: <iv(12)>:<tag(16)>:<ciphertext>  (all hex).
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGO = 'aes-256-gcm';
const IV_LEN = 12;

function keyBytes(hexKey: string): Buffer {
  if (!/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new Error('CONNECTION_SECRET_KEY must be 32 bytes hex (64 chars).');
  }
  return Buffer.from(hexKey, 'hex');
}

export function encryptPassword(plain: string, keyHex: string): string {
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, keyBytes(keyHex), iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${ct.toString('hex')}`;
}

export function decryptPassword(cipherText: string, keyHex: string): string {
  const [ivHex, tagHex, ctHex] = cipherText.split(':');
  if (!ivHex || !tagHex || !ctHex) throw new Error('Malformed ciphertext');
  const decipher = createDecipheriv(ALGO, keyBytes(keyHex), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const pt = Buffer.concat([decipher.update(Buffer.from(ctHex, 'hex')), decipher.final()]);
  return pt.toString('utf8');
}
