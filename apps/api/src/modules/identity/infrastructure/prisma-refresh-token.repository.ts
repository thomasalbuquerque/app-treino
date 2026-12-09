import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma.service.js';
import type { RefreshTokenRecord, RefreshTokenRepository } from '../domain/index.js';

@Injectable()
export class PrismaRefreshTokenRepository implements RefreshTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(t: RefreshTokenRecord) {
    await this.prisma.db.refreshToken.create({ data: t });
  }

  findByHash(tokenHash: string) {
    return this.prisma.db.refreshToken.findUnique({ where: { tokenHash } });
  }

  async revoke(id: string, at: Date) {
    const r = await this.prisma.db.refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: at },
    });
    return r.count === 1;
  }
}
