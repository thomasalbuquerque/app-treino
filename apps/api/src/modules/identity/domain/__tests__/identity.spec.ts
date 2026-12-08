import { describe, expect, it } from 'vitest';
import { Email } from '../email.vo.js';
import { isRefreshTokenUsable } from '../refresh-token.js';
import { User } from '../user.entity.js';

const hash = '$argon2id$v=19$m=65536,t=3,p=4$abcdefghijklmnop$abcdefghijklmnopqrstuv';

describe('identity domain', () => {
  it('normalizes emails', () => {
    expect(Email.create('  Foo@Bar.COM ').value).toBe('foo@bar.com');
    expect(() => Email.create('nope')).toThrow();
  });

  it('defaults timezone to America/Sao_Paulo and validates it', () => {
    const u = User.create({
      id: 'u1',
      email: 'a@b.co',
      passwordHash: hash,
      name: ' ',
      createdAt: new Date(),
    });
    expect(u.timezone).toBe('America/Sao_Paulo');
    expect(u.name).toBeNull();
    expect(() =>
      User.create({
        id: 'u1',
        email: 'a@b.co',
        passwordHash: hash,
        name: null,
        timezone: 'Mars/Base',
        createdAt: new Date(),
      }),
    ).toThrow();
  });

  it('refresh token usable only when not revoked nor expired', () => {
    const now = new Date('2026-12-07T00:00:00Z');
    const t = {
      id: '1',
      userId: 'u',
      tokenHash: 'h',
      createdAt: now,
      expiresAt: new Date('2026-12-08T00:00:00Z'),
      revokedAt: null,
    };
    expect(isRefreshTokenUsable(t, now)).toBe(true);
    expect(isRefreshTokenUsable({ ...t, revokedAt: now }, now)).toBe(false);
    expect(isRefreshTokenUsable(t, new Date('2026-12-09T00:00:00Z'))).toBe(false);
  });
});
