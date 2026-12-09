import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma.service.js';
import { User, type UserRepository } from '../domain/index.js';
import type { User as PrismaUser } from '../../../generated/prisma/client.js';

const toDomain = (row: PrismaUser) =>
  User.restore({
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    name: row.name,
    timezone: row.timezone,
    createdAt: row.createdAt,
  });

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string) {
    const row = await this.prisma.db.user.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByEmail(email: string) {
    const row = await this.prisma.db.user.findUnique({ where: { email } });
    return row ? toDomain(row) : null;
  }

  async create(user: User) {
    const p = user.toProps();
    await this.prisma.db.user.create({
      data: {
        id: p.id,
        email: p.email,
        passwordHash: p.passwordHash,
        name: p.name,
        timezone: p.timezone,
        createdAt: p.createdAt,
      },
    });
  }
}
