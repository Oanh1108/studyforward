import { BadRequestException, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { MAX_PATHS_PER_USER, sanitizeBulkPath } from './bulk-path.js';
import { LearningPath, LearningPathSection, LearningPathItem, LearningPathProgress } from './learning-path.entity.js';

// A request body is whatever the sender likes: an `id`, `pathId` or `sectionId` in it would let
// `save` reach another person's rows. Only these fields are ever taken from one.
const PATH_FIELDS = ['title', 'description', 'goal', 'expectedLevel', 'isPrivate'] as const;
const SECTION_FIELDS = ['title', 'orderIndex'] as const;
const ITEM_FIELDS = ['title', 'type', 'referenceId', 'orderIndex'] as const;

function pick<T, K extends keyof T>(data: T | undefined, keys: readonly K[]): Partial<T> {
  const picked: Partial<T> = {};
  for (const key of keys) if (data?.[key] !== undefined) picked[key] = data[key];
  return picked;
}

@Injectable()
export class LearningPathsService {
  constructor(
    @InjectRepository(LearningPath) private pathsRepo: Repository<LearningPath>,
    @InjectRepository(LearningPathSection) private sectionsRepo: Repository<LearningPathSection>,
    @InjectRepository(LearningPathItem) private itemsRepo: Repository<LearningPathItem>,
    @InjectRepository(LearningPathProgress) private progressRepo: Repository<LearningPathProgress>,
  ) {}

  async createPath(userId: number, data: Partial<LearningPath>) {
    const path = this.pathsRepo.create({ ...pick(data, PATH_FIELDS), userId });
    return this.pathsRepo.save(path);
  }

  /** A whole path with its sections and steps in one request, saved together or not at all. */
  async createPathWithSections(userId: number, raw: unknown) {
    const input = sanitizeBulkPath(raw);
    if ((await this.pathsRepo.count({ where: { userId } })) >= MAX_PATHS_PER_USER) {
      throw new BadRequestException(`Bạn đã có ${MAX_PATHS_PER_USER} lộ trình. Hãy xóa bớt trước khi thêm.`);
    }
    return this.pathsRepo.manager.transaction(async (m) => {
      const path = await m.save(
        m.create(LearningPath, {
          userId,
          title: input.title,
          description: input.description,
          goal: input.goal,
          expectedLevel: input.expectedLevel,
          isPrivate: true,
        }),
      );
      for (const [si, sec] of input.sections.entries()) {
        const section = await m.save(m.create(LearningPathSection, { pathId: path.id, title: sec.title, orderIndex: si }));
        if (sec.items.length) {
          await m.save(
            sec.items.map((it, ii) => m.create(LearningPathItem, { sectionId: section.id, orderIndex: ii, ...it })),
          );
        }
      }
      return path;
    });
  }

  async getMyPaths(userId: number) {
    return this.pathsRepo.find({ where: { userId }, order: { createdAt: 'DESC' } });
  }

  async getPath(id: number, userId: number) {
    const path = await this.pathsRepo.findOne({ where: { id } });
    if (!path) throw new NotFoundException('Path not found');
    if (path.isPrivate && path.userId !== userId) throw new ForbiddenException('Access denied');

    const sections = await this.sectionsRepo.find({ where: { pathId: id }, order: { orderIndex: 'ASC' } });
    if (sections.length === 0) return { ...path, sections: [] };
    const items = await this.itemsRepo.find({
      where: sections.map(s => ({ sectionId: s.id })),
      order: { orderIndex: 'ASC' }
    });

    const progress = await this.progressRepo.find({ where: { userId } });
    const completedItems = new Set(progress.map(p => p.itemId));

    const enrichedSections = sections.map(s => ({
      ...s,
      items: items.filter(i => i.sectionId === s.id).map(i => ({
        ...i,
        completed: completedItems.has(i.id)
      }))
    }));

    return { ...path, sections: enrichedSections };
  }

  async updatePath(id: number, userId: number, data: Partial<LearningPath>) {
    const path = await this.pathsRepo.findOne({ where: { id, userId } });
    if (!path) throw new NotFoundException('Path not found');
    Object.assign(path, pick(data, PATH_FIELDS));
    return this.pathsRepo.save(path);
  }

  async deletePath(id: number, userId: number) {
    const path = await this.pathsRepo.findOne({ where: { id, userId } });
    if (!path) throw new NotFoundException();
    await this.pathsRepo.manager.transaction(async (m) => {
      const sectionIds = (await m.find(LearningPathSection, { where: { pathId: id }, select: { id: true } })).map((x) => x.id);
      await this.removeSectionsOf(m, sectionIds);
      await m.remove(path);
    });
    return { success: true };
  }

  /** Deletes sections together with their steps and the progress recorded on those steps. */
  private async removeSectionsOf(m: EntityManager, sectionIds: number[]) {
    if (sectionIds.length === 0) return;
    const itemIds = (await m.find(LearningPathItem, { where: { sectionId: In(sectionIds) }, select: { id: true } })).map((x) => x.id);
    if (itemIds.length) {
      await m.delete(LearningPathProgress, { itemId: In(itemIds) });
      await m.delete(LearningPathItem, { id: In(itemIds) });
    }
    await m.delete(LearningPathSection, { id: In(sectionIds) });
  }

  async createSection(pathId: number, userId: number, title: string) {
    const path = await this.pathsRepo.findOne({ where: { id: pathId, userId } });
    if (!path) throw new ForbiddenException();
    
    const count = await this.sectionsRepo.count({ where: { pathId } });
    const section = this.sectionsRepo.create({ pathId, title, orderIndex: count });
    return this.sectionsRepo.save(section);
  }

  async updateSection(sectionId: number, userId: number, data: Partial<LearningPathSection>) {
    const section = await this.sectionsRepo.findOne({ where: { id: sectionId } });
    if (!section) throw new NotFoundException();
    const path = await this.pathsRepo.findOne({ where: { id: section.pathId, userId } });
    if (!path) throw new ForbiddenException();
    
    Object.assign(section, pick(data, SECTION_FIELDS));
    return this.sectionsRepo.save(section);
  }

  async deleteSection(sectionId: number, userId: number) {
    const section = await this.sectionsRepo.findOne({ where: { id: sectionId } });
    if (!section) throw new NotFoundException();
    const path = await this.pathsRepo.findOne({ where: { id: section.pathId, userId } });
    if (!path) throw new ForbiddenException();
    
    await this.sectionsRepo.manager.transaction((m) => this.removeSectionsOf(m, [section.id]));
    return { success: true };
  }

  async createItem(sectionId: number, userId: number, data: Partial<LearningPathItem>) {
    const section = await this.sectionsRepo.findOne({ where: { id: sectionId } });
    if (!section) throw new NotFoundException();
    const path = await this.pathsRepo.findOne({ where: { id: section.pathId, userId } });
    if (!path) throw new ForbiddenException();

    const count = await this.itemsRepo.count({ where: { sectionId } });
    const item = this.itemsRepo.create({ ...pick(data, ITEM_FIELDS), sectionId, orderIndex: count });
    return this.itemsRepo.save(item);
  }

  async updateItem(itemId: number, userId: number, data: Partial<LearningPathItem>) {
    const item = await this.itemsRepo.findOne({ where: { id: itemId } });
    if (!item) throw new NotFoundException();
    
    const section = await this.sectionsRepo.findOne({ where: { id: item.sectionId } });
    const path = await this.pathsRepo.findOne({ where: { id: section?.pathId, userId } });
    if (!path) throw new ForbiddenException();

    Object.assign(item, pick(data, ITEM_FIELDS));
    return this.itemsRepo.save(item);
  }

  async deleteItem(itemId: number, userId: number) {
    const item = await this.itemsRepo.findOne({ where: { id: itemId } });
    if (!item) throw new NotFoundException();
    
    const section = await this.sectionsRepo.findOne({ where: { id: item.sectionId } });
    const path = await this.pathsRepo.findOne({ where: { id: section?.pathId, userId } });
    if (!path) throw new ForbiddenException();

    await this.itemsRepo.manager.transaction(async (m) => {
      await m.delete(LearningPathProgress, { itemId: item.id });
      await m.delete(LearningPathItem, { id: item.id });
    });
    return { success: true };
  }

  async reorderItems(sectionId: number, userId: number, itemIds: number[]) {
    const section = await this.sectionsRepo.findOne({ where: { id: sectionId } });
    const path = await this.pathsRepo.findOne({ where: { id: section?.pathId, userId } });
    if (!path) throw new ForbiddenException();

    for (let i = 0; i < itemIds.length; i++) {
      await this.itemsRepo.update({ id: itemIds[i], sectionId }, { orderIndex: i });
    }
    return { success: true };
  }

  async markItemCompleted(itemId: number, userId: number) {
    const existing = await this.progressRepo.findOne({ where: { itemId, userId } });
    if (!existing) {
      const progress = this.progressRepo.create({ itemId, userId });
      await this.progressRepo.save(progress);
    }
    return { success: true };
  }

  async unmarkItemCompleted(itemId: number, userId: number) {
    await this.progressRepo.delete({ itemId, userId });
    return { success: true };
  }
}
