import { describe, it, expect } from 'vitest';
import { encryptPassword, decryptPassword } from '../src/modules/connections/crypto.js';
import { randomBytes } from 'node:crypto';

const KEY = randomBytes(32).toString('hex');

describe('connection password crypto', () => {
  it('round-trips a password through AES-GCM', () => {
    const ct = encryptPassword('s3cr3t!Ω', KEY);
    expect(ct).toMatch(/^[0-9a-f]+:[0-9a-f]+:[0-9a-f]+$/);
    expect(decryptPassword(ct, KEY)).toBe('s3cr3t!Ω');
  });

  it('emits a fresh IV on each call', () => {
    expect(encryptPassword('x', KEY)).not.toBe(encryptPassword('x', KEY));
  });

  it('fails decryption with a different key', () => {
    const ct = encryptPassword('hello', KEY);
    const other = randomBytes(32).toString('hex');
    expect(() => decryptPassword(ct, other)).toThrow();
  });

  it('rejects malformed keys', () => {
    expect(() => encryptPassword('x', 'too-short')).toThrow();
  });
});
