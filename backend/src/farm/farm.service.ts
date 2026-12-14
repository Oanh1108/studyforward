import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { DataSource, EntityManager, MoreThan } from 'typeorm';
import { CompanionItem, Companion } from '../companion/companion.entity.js';
import { clampFullness, currentFullness } from '../companion/companion.logic.js';
import { CompanionService } from '../companion/companion.service.js';
import { lockCompanion, spendStars } from '../companion/wallet.js';
import { FocusSession } from '../focus/focus.entity.js';
import { User } from '../users/user.entity.js';
import type { CropDto, PlantDto, SlotDto } from './farm.dto.js';
import { Farm, type Plot } from './farm.entity.js';
import { CROPS, UNLOCK_PRICES, cropById, growthOf, normalizePlots, produceItemId, seedItemId } from './farm.logic.js';

/** Lets crops be grown by hand on a developer's machine. Off unless asked for, and never in production. */
export const farmTestMode = () => process.env.FARM_TEST_MODE === '1' && process.env.NODE_ENV !== 'production';

/**
 * The study farm. Stars, seeds and produce are the ones the companion already uses, and every change runs under the
 * same lock on the learner's companion row, so nothing can be spent or harvested twice.
 */
@Injectable()
export class FarmService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly companion: CompanionService,
  ) {}

  /** The garden, together with the companion, since most farm actions change both. */
  async getState(userId: number) {
    const manager = this.dataSource.manager;
    const farm = await manager.findOne(Farm, { where: { userId } });
    const plots = normalizePlots(farm?.plots);
    const growing = plots.flatMap((p) => (p.planting ? [p.planting] : []));
    const sessions = growing.length
      ? await manager.find(FocusSession, {
          where: { userId, id: MoreThan(Math.min(...growing.map((p) => p.afterSessionId))) },
          select: { id: true, actualMinutes: true },
        })
      : [];
    return {
      farm: {
        plots: plots.map((plot, slot) => {
          const planting = plot.planting;
          const studied = planting ? sessions.filter((s) => s.id > planting.afterSessionId).reduce((sum, s) => sum + s.actualMinutes, 0) : 0;
          return {
            slot,
            unlocked: plot.unlocked,
            unlockPrice: plot.unlocked ? null : (UNLOCK_PRICES[slot] ?? null),
            crop: planting ? { cropId: planting.cropId, ...growthOf(planting, studied) } : null,
          };
        }),
        crops: CROPS,
        testMode: farmTestMode(),
      },
      companion: await this.companion.getState(userId),
    };
  }

  async buySeed(userId: number, dto: CropDto) {
    const crop = cropById(dto.cropId)!;
    const qty = dto.qty ?? 1;
    await this.change(userId, async (manager) => {
      await spendStars(manager, userId, crop.seedPrice * qty);
      await this.give(manager, userId, seedItemId(crop.id), qty);
    });
    return this.getState(userId);
  }

  async unlock(userId: number, dto: SlotDto) {
    await this.changePlot(userId, dto.slot, async (plot, manager) => {
      const price = UNLOCK_PRICES[dto.slot];
      if (plot.unlocked || price === undefined) throw new BadRequestException('Ô đất này đã mở rồi.');
      await spendStars(manager, userId, price);
      plot.unlocked = true;
    });
    return this.getState(userId);
  }

  async plant(userId: number, dto: PlantDto) {
    await this.changePlot(userId, dto.slot, async (plot, manager) => {
      if (!plot.unlocked) throw new BadRequestException('Ô đất này chưa mở.');
      if (plot.planting) throw new BadRequestException('Ô đất này đang có cây.');
      await this.take(manager, userId, seedItemId(dto.cropId), 1, 'Bạn chưa có hạt giống này, hãy mua ở cửa hàng.');
      const newest = await manager.findOne(FocusSession, { where: { userId }, order: { id: 'DESC' }, select: { id: true } });
      plot.planting = { cropId: dto.cropId, plantedAt: new Date().toISOString(), afterSessionId: newest?.id ?? 0, bonusMinutes: 0 };
    });
    return this.getState(userId);
  }

  async harvest(userId: number, dto: SlotDto) {
    await this.changePlot(userId, dto.slot, async (plot, manager) => {
      const planting = plot.planting;
      if (!planting) throw new BadRequestException('Ô đất này chưa trồng gì.');
      const sessions = await manager.find(FocusSession, { where: { userId, id: MoreThan(planting.afterSessionId) }, select: { id: true, actualMinutes: true } });
      const growth = growthOf(planting, sessions.reduce((sum, s) => sum + s.actualMinutes, 0));
      if (growth.stage !== 'ripe') throw new BadRequestException(`Cây chưa chín, còn ${growth.minutesLeft} phút học nữa.`);
      await this.give(manager, userId, produceItemId(planting.cropId), 1);
      plot.planting = null;
    });
    return this.getState(userId);
  }

  async sell(userId: number, dto: CropDto) {
    const crop = cropById(dto.cropId)!;
    const qty = dto.qty ?? 1;
    await this.change(userId, async (manager) => {
      await this.take(manager, userId, produceItemId(crop.id), qty, 'Bạn không đủ nông sản để bán.');
      await manager.increment(User, { id: userId }, 'stars', crop.sellPrice * qty);
    });
    return this.getState(userId);
  }

  /** A home-grown meal is a treat: it can be eaten even when the character is full. */
  async eat(userId: number, dto: CropDto) {
    const crop = cropById(dto.cropId)!;
    await this.change(userId, async (manager, companion) => {
      await this.take(manager, userId, produceItemId(crop.id), 1, 'Bạn chưa có nông sản này.');
      const now = new Date();
      const fullness = clampFullness(currentFullness(companion.fullness, companion.fullnessAt, now) + crop.fullness);
      await manager.update(Companion, { userId }, { fullness, fullnessAt: now });
    });
    return this.getState(userId);
  }

  /** Test mode only: pushes a crop on by one stage. */
  async testGrow(userId: number, dto: SlotDto) {
    if (!farmTestMode()) throw new ForbiddenException('Chế độ test đang tắt.');
    await this.changePlot(userId, dto.slot, async (plot) => {
      if (!plot.planting) throw new BadRequestException('Ô đất này chưa trồng gì.');
      plot.planting.bonusMinutes += Math.ceil((cropById(plot.planting.cropId)?.growMinutes ?? 0) / 2);
    });
    return this.getState(userId);
  }

  private change(userId: number, work: (manager: EntityManager, companion: Companion) => Promise<void>) {
    return this.dataSource.transaction(async (manager) => work(manager, await lockCompanion(manager, userId)));
  }

  private changePlot(userId: number, slot: number, work: (plot: Plot, manager: EntityManager) => Promise<void>) {
    return this.change(userId, async (manager) => {
      const farm = await manager.findOne(Farm, { where: { userId } });
      const plots = normalizePlots(farm?.plots);
      await work(plots[slot], manager);
      if (farm) await manager.update(Farm, { userId }, { plots });
      else await manager.insert(Farm, { userId, plots });
    });
  }

  private async give(manager: EntityManager, userId: number, itemId: string, qty: number) {
    const owned = await manager.findOne(CompanionItem, { where: { userId, itemId } });
    if (owned) await manager.update(CompanionItem, { id: owned.id }, { qty: owned.qty + qty });
    else await manager.insert(CompanionItem, { userId, itemId, qty });
  }

  private async take(manager: EntityManager, userId: number, itemId: string, qty: number, missing: string) {
    const owned = await manager.findOne(CompanionItem, { where: { userId, itemId } });
    if (!owned || owned.qty < qty) throw new BadRequestException(missing);
    if (owned.qty > qty) await manager.update(CompanionItem, { id: owned.id }, { qty: owned.qty - qty });
    else await manager.delete(CompanionItem, { id: owned.id });
  }
}
