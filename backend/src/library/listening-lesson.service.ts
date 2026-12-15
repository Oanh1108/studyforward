import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { CourseLanguage } from '../common/course-language.js';
import { Repository } from 'typeorm';
import { ListeningLesson } from './listening-lesson.entity.js';
import type { ListeningLessonDto } from './listening-lesson.dto.js';

const clean = (s?: string) => (s ?? '').trim();

function toLesson(dto: ListeningLessonDto): Partial<ListeningLesson> {
  const fileUrl = clean(dto.fileUrl);
  if (fileUrl && !/^https:\/\/\S+$/i.test(fileUrl)) throw new BadRequestException('Link file phải bắt đầu bằng https://');
  return {
    ...(dto.language ? { language: dto.language } : {}),
    title: clean(dto.title),
    category: clean(dto.category),
    level: dto.level ?? 'B1',
    description: clean(dto.description),
    audioUrl: clean(dto.audioUrl),
    transcript: (dto.transcript ?? '').replace(/\r\n/g, '\n').trim(),
    fileUrl: fileUrl || null,
    fileName: fileUrl ? clean(dto.fileName) || null : null,
  };
}

@Injectable()
export class ListeningLessonService {
  constructor(@InjectRepository(ListeningLesson) private readonly lessons: Repository<ListeningLesson>) {}

  list(language: CourseLanguage = 'en') {
    return this.lessons.find({ where: { language }, order: { category: 'ASC', id: 'ASC' } });
  }

  create(dto: ListeningLessonDto) {
    return this.lessons.save(this.lessons.create(toLesson(dto)));
  }

  async update(id: number, dto: ListeningLessonDto) {
    const lesson = await this.find(id);
    return this.lessons.save(Object.assign(lesson, toLesson(dto)));
  }

  async remove(id: number) {
    await this.lessons.remove(await this.find(id));
    return { success: true };
  }

  private async find(id: number) {
    if (!Number.isInteger(id)) throw new NotFoundException('Không tìm thấy bài nghe.');
    const lesson = await this.lessons.findOneBy({ id });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài nghe.');
    return lesson;
  }
}
