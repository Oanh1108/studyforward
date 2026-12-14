import { BadRequestException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { User } from '../users/user.entity.js';
import { Companion } from './companion.entity.js';

/** Locks and returns the learner's companion row, which serialises everything they spend or use. */
export async function lockCompanion(manager: EntityManager, userId: number): Promise<Companion> {
  const companion = await manager.findOne(Companion, { where: { userId }, lock: { mode: 'pessimistic_write' } });
  if (!companion) throw new BadRequestException('Hãy tạo nhân vật trước.');
  return companion;
}

/** Takes stars off the balance only if there are enough; one statement, so the balance can never go negative. */
export async function spendStars(manager: EntityManager, userId: number, cost: number): Promise<void> {
  const result = await manager
    .createQueryBuilder()
    .update(User)
    .set({ stars: () => '"stars" - :cost' })
    .where('"id" = :id AND "stars" >= :cost', { id: userId })
    .setParameter('cost', cost)
    .execute();
  if (!result.affected) throw new BadRequestException('Bạn chưa đủ sao. Học thêm để kiếm sao nhé!');
}
