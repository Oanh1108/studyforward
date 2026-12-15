import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { CourseLanguage } from '../common/course-language.js';
import { Repository } from 'typeorm';
import { CommunicationScenario } from './communication-scenario.entity.js';
import type { ScenarioDto } from './communication-scenario.dto.js';
import type { Scenario } from './communication.scenarios.js';

/** Custom scenarios are addressed as "c-<id>" so they can never collide with a built-in key. */
export const CUSTOM_PREFIX = 'c-';
export const customId = (id: number) => `${CUSTOM_PREFIX}${id}`;

const trim = (s: string) => s.trim();

const toRow = (dto: ScenarioDto): Partial<CommunicationScenario> => ({
  ...(dto.language ? { language: dto.language } : {}),
  tag: trim(dto.tag),
  title: trim(dto.title),
  description: trim(dto.description ?? ''),
  level: dto.level,
  roleLabel: trim(dto.roleLabel),
  aiRole: trim(dto.aiRole),
  userRole: trim(dto.userRole),
  setting: trim(dto.setting),
  goals: dto.goals.map(trim) as [string, string, string],
});

/** What the frontend shows: the same shape as its built-in list. */
const toView = (r: CommunicationScenario) => ({
  id: customId(r.id),
  tag: r.tag,
  title: r.title,
  desc: r.description,
  level: r.level,
  role: r.roleLabel,
  goals: r.goals,
  custom: true,
});

@Injectable()
export class CommunicationScenarioService {
  constructor(@InjectRepository(CommunicationScenario) private readonly rows: Repository<CommunicationScenario>) {}

  async list(language: CourseLanguage = 'en') {
    return (await this.rows.find({ where: { language }, order: { id: 'ASC' } })).map(toView);
  }

  /** Every field, the prompt ones included, for the admin's edit form. */
  adminList(language: CourseLanguage = 'en') {
    return this.rows.find({ where: { language }, order: { id: 'ASC' } });
  }

  async create(dto: ScenarioDto) {
    return toView(await this.rows.save(this.rows.create(toRow(dto))));
  }

  async update(id: number, dto: ScenarioDto) {
    const row = await this.find(id);
    return toView(await this.rows.save(Object.assign(row, toRow(dto))));
  }

  async remove(id: number) {
    await this.rows.remove(await this.find(id));
    return { success: true };
  }

  /** The prompt data of a custom scenario id, or undefined when it is not one (or was deleted). */
  async promptOf(scenarioId: string): Promise<Scenario | undefined> {
    if (!scenarioId.startsWith(CUSTOM_PREFIX)) return undefined;
    const id = Number(scenarioId.slice(CUSTOM_PREFIX.length));
    if (!Number.isInteger(id)) return undefined;
    const r = await this.rows.findOneBy({ id });
    return r ? { tag: r.tag, level: r.level, role: r.aiRole, userRole: r.userRole, setting: r.setting, goals: r.goals } : undefined;
  }

  private async find(id: number) {
    const row = Number.isInteger(id) ? await this.rows.findOneBy({ id }) : null;
    if (!row) throw new NotFoundException('Không tìm thấy tình huống.');
    return row;
  }
}
