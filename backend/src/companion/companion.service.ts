import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { User } from '../users/user.entity.js';
import {
  CHARACTER_PRESETS,
  CLOTHES,
  FOODS,
  PETS,
  STARTER_FOOD,
  STARTER_STARS,
  clothingById,
  foodById,
  petByKind,
  type OutfitSlot,
} from './companion.catalog.js';
import type { AdoptPetDto, BuyDto, CreateCompanionDto, EquipDto, FeedDto, RenameDto } from './companion.dto.js';
import { Companion, CompanionItem } from './companion.entity.js';
import { MAX_FULLNESS, MINUTES_PER_STAR, STREAK_BONUS_FROM, STREAK_BONUS_STARS, clampFullness, currentFullness, moodFor } from './companion.logic.js';

const UNIQUE_VIOLATION = '23505';

/**
 * The learner's character and pet: create, shop with stars, dress up, feed.
 * Every change runs in one transaction that first locks the learner's own companion row, so two quick taps (or two
 * tabs) cannot spend the same stars twice; stars are taken with a conditional update that cannot go below zero.
 */
@Injectable()
export class CompanionService {
  constructor(private readonly dataSource: DataSource) {}

  getState(userId: number) {
    return this.view(this.dataSource.manager, userId);
  }

  async create(userId: number, dto: CreateCompanionDto) {
    try {
      await this.dataSource.transaction(async (manager) => {
        if (!(await manager.exists(User, { where: { id: userId } }))) throw new NotFoundException('Người dùng không tồn tại');
        if (await manager.exists(Companion, { where: { userId } })) throw new ConflictException('Bạn đã có nhân vật rồi.');
        await manager.insert(Companion, { userId, preset: dto.preset, name: dto.name });
        await manager.increment(User, { id: userId }, 'stars', STARTER_STARS);
        for (const [itemId, qty] of Object.entries(STARTER_FOOD)) await manager.insert(CompanionItem, { userId, itemId, qty });
      });
    } catch (error) {
      // Two requests at once both pass the check above; the unique index on userId lets only one through.
      if ((error as { code?: string }).code === UNIQUE_VIOLATION) throw new ConflictException('Bạn đã có nhân vật rồi.');
      throw error;
    }
    return this.getState(userId);
  }

  async rename(userId: number, dto: RenameDto) {
    await this.dataSource.transaction(async (manager) => {
      const companion = await this.lock(manager, userId);
      if (dto.target === 'pet') {
        if (!companion.petKind) throw new BadRequestException('Bạn chưa có thú cưng.');
        await manager.update(Companion, { userId }, { petName: dto.name });
      } else {
        await manager.update(Companion, { userId }, { name: dto.name });
      }
    });
    return this.getState(userId);
  }

  async buy(userId: number, dto: BuyDto) {
    const clothing = clothingById(dto.itemId);
    const food = foodById(dto.itemId);
    if (!clothing && !food) throw new BadRequestException('Món đồ này không có trong cửa hàng.');
    await this.dataSource.transaction(async (manager) => {
      await this.lock(manager, userId);
      const owned = await manager.findOne(CompanionItem, { where: { userId, itemId: dto.itemId } });
      if (clothing) {
        if (owned) throw new ConflictException('Bạn đã có món này rồi.');
        await this.spend(manager, userId, clothing.price);
        await manager.insert(CompanionItem, { userId, itemId: clothing.id, qty: 1 });
        return;
      }
      const qty = dto.qty ?? 1;
      await this.spend(manager, userId, food!.price * qty);
      if (owned) await manager.update(CompanionItem, { id: owned.id }, { qty: owned.qty + qty });
      else await manager.insert(CompanionItem, { userId, itemId: food!.id, qty });
    });
    return this.getState(userId);
  }

  async adoptPet(userId: number, dto: AdoptPetDto) {
    const pet = petByKind(dto.kind);
    if (!pet) throw new BadRequestException('Loại thú cưng này không có.');
    await this.dataSource.transaction(async (manager) => {
      const companion = await this.lock(manager, userId);
      if (companion.petKind) throw new ConflictException('Bạn đã có thú cưng rồi.');
      await this.spend(manager, userId, pet.price);
      await manager.update(Companion, { userId }, { petKind: pet.kind, petName: dto.name, petFullness: MAX_FULLNESS, petFullnessAt: new Date() });
    });
    return this.getState(userId);
  }

  async equip(userId: number, dto: EquipDto) {
    const slot = dto.slot as OutfitSlot;
    const item = dto.itemId ? clothingById(dto.itemId) : undefined;
    if (dto.itemId && (!item || item.slot !== slot)) throw new BadRequestException('Món đồ này không mặc được ở vị trí đó.');
    await this.dataSource.transaction(async (manager) => {
      const companion = await this.lock(manager, userId);
      const outfit = { ...companion.outfit };
      if (item) {
        if (!(await manager.exists(CompanionItem, { where: { userId, itemId: item.id } }))) throw new BadRequestException('Bạn chưa mua món này.');
        outfit[slot] = item.id;
      } else {
        delete outfit[slot];
      }
      await manager.update(Companion, { userId }, { outfit });
    });
    return this.getState(userId);
  }

  async feed(userId: number, dto: FeedDto) {
    const food = foodById(dto.foodId);
    if (!food) throw new BadRequestException('Món ăn này không có.');
    if (food.for !== dto.target) throw new BadRequestException(dto.target === 'pet' ? 'Món này không dành cho thú cưng.' : 'Món này không dành cho nhân vật.');
    await this.dataSource.transaction(async (manager) => {
      const companion = await this.lock(manager, userId);
      if (dto.target === 'pet' && !companion.petKind) throw new BadRequestException('Bạn chưa có thú cưng.');
      const bag = await manager.findOne(CompanionItem, { where: { userId, itemId: food.id } });
      if (!bag || bag.qty < 1) throw new BadRequestException('Bạn chưa có món này, hãy mua ở cửa hàng.');
      const now = new Date();
      const isPet = dto.target === 'pet';
      const before = isPet ? currentFullness(companion.petFullness, companion.petFullnessAt, now) : currentFullness(companion.fullness, companion.fullnessAt, now);
      if (before >= MAX_FULLNESS) throw new BadRequestException(isPet ? 'Thú cưng đã no rồi.' : 'Nhân vật đã no rồi.');
      const after = clampFullness(before + food.fullness);
      if (isPet) await manager.update(Companion, { userId }, { petFullness: after, petFullnessAt: now });
      else await manager.update(Companion, { userId }, { fullness: after, fullnessAt: now });
      if (bag.qty > 1) await manager.update(CompanionItem, { id: bag.id }, { qty: bag.qty - 1 });
      else await manager.delete(CompanionItem, { id: bag.id });
    });
    return this.getState(userId);
  }

  /** Locks and returns the learner's companion row, which serialises everything else they do here. */
  private async lock(manager: EntityManager, userId: number): Promise<Companion> {
    const companion = await manager.findOne(Companion, { where: { userId }, lock: { mode: 'pessimistic_write' } });
    if (!companion) throw new BadRequestException('Hãy tạo nhân vật trước.');
    return companion;
  }

  /** Takes stars off the balance only if there are enough; one statement, so the balance can never go negative. */
  private async spend(manager: EntityManager, userId: number, cost: number): Promise<void> {
    const result = await manager
      .createQueryBuilder()
      .update(User)
      .set({ stars: () => '"stars" - :cost' })
      .where('"id" = :id AND "stars" >= :cost', { id: userId })
      .setParameter('cost', cost)
      .execute();
    if (!result.affected) throw new BadRequestException('Bạn chưa đủ sao. Học thêm để kiếm sao nhé!');
  }

  private async view(manager: EntityManager, userId: number, now: Date = new Date()) {
    const user = await manager.findOne(User, { where: { id: userId }, select: { id: true, stars: true, starMinutes: true } });
    if (!user) throw new NotFoundException('Người dùng không tồn tại');
    const companion = await manager.findOne(Companion, { where: { userId } });
    const bag = await manager.find(CompanionItem, { where: { userId } });
    const inventory: Record<string, number> = {};
    for (const item of bag) inventory[item.itemId] = item.qty;

    const characterFullness = companion ? currentFullness(companion.fullness, companion.fullnessAt, now) : 0;
    const petFullness = companion?.petKind ? currentFullness(companion.petFullness, companion.petFullnessAt, now) : 0;
    return {
      stars: user.stars || 0,
      starMinutes: user.starMinutes || 0,
      character: companion
        ? { preset: companion.preset, name: companion.name, fullness: characterFullness, mood: moodFor(characterFullness), outfit: companion.outfit ?? {} }
        : null,
      pet: companion?.petKind ? { kind: companion.petKind, name: companion.petName ?? '', fullness: petFullness, mood: moodFor(petFullness) } : null,
      inventory,
      catalog: { presets: [...CHARACTER_PRESETS], clothes: CLOTHES, foods: FOODS, pets: PETS },
      rules: { minutesPerStar: MINUTES_PER_STAR, streakBonusFrom: STREAK_BONUS_FROM, streakBonusStars: STREAK_BONUS_STARS },
    };
  }
}
