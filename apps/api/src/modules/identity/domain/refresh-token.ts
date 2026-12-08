export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export function isRefreshTokenUsable(t: RefreshTokenRecord, now: Date): boolean {
  return t.revokedAt === null && t.expiresAt.getTime() > now.getTime();
}
