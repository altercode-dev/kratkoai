import { describe, it, expect } from 'vitest';
import { encrypt, decrypt, hashToken } from '../src/utils/crypto';

describe('Crypto Utilities', () => {
  const TEST_KEY = 'test-encryption-key-32-chars!!';

  it('encrypts and decrypts round-trip', async () => {
    const plaintext = 'Hello, KratkoAI!';
    const ciphertext = await encrypt(plaintext, TEST_KEY);
    const decrypted = await decrypt(ciphertext, TEST_KEY);
    expect(decrypted).toBe(plaintext);
  });

  it('produces base64 ciphertext', async () => {
    const ciphertext = await encrypt('test', TEST_KEY);
    expect(ciphertext).toMatch(/^[A-Za-z0-9+/=]+$/);
  });

  it('produces different ciphertext for same plaintext', async () => {
    const plaintext = 'same input';
    const a = await encrypt(plaintext, TEST_KEY);
    const b = await encrypt(plaintext, TEST_KEY);
    expect(a).not.toBe(b);
  });

  it('fails to decrypt with wrong key', async () => {
    const ciphertext = await encrypt('secret', TEST_KEY);
    await expect(decrypt(ciphertext, 'wrong-key-00000000000000000000000')).rejects.toThrow();
  });

  it('hashToken returns consistent SHA-256 hex', async () => {
    const token = 'my-api-token';
    const a = await hashToken(token);
    const b = await hashToken(token);
    expect(a).toBe(b);
  });

  it('hashToken returns 64-char hex string', async () => {
    const hash = await hashToken('anything');
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('hashToken produces different hashes for different inputs', async () => {
    const a = await hashToken('token-a');
    const b = await hashToken('token-b');
    expect(a).not.toBe(b);
  });

  it('handles empty string encryption', async () => {
    const ciphertext = await encrypt('', TEST_KEY);
    const decrypted = await decrypt(ciphertext, TEST_KEY);
    expect(decrypted).toBe('');
  });

  it('handles unicode plaintext', async () => {
    const plaintext = 'Привет мир 🚀';
    const ciphertext = await encrypt(plaintext, TEST_KEY);
    const decrypted = await decrypt(ciphertext, TEST_KEY);
    expect(decrypted).toBe(plaintext);
  });

  it('handles long plaintext', async () => {
    const plaintext = 'a'.repeat(10000);
    const ciphertext = await encrypt(plaintext, TEST_KEY);
    const decrypted = await decrypt(ciphertext, TEST_KEY);
    expect(decrypted).toBe(plaintext);
  });
});
