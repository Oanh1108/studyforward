import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { CourseLanguage } from '../common/course-language.js';
import { Repository } from 'typeorm';
import { LibraryVideo } from './library-video.entity.js';
import type { LibraryVideoDto } from './library-video.dto.js';

const YOUTUBE_ID = /^[\w-]{11}$/;

@Injectable()
export class LibraryVideoService {
  constructor(@InjectRepository(LibraryVideo) private readonly videos: Repository<LibraryVideo>) {}

  list(language: CourseLanguage = 'en') {
    return this.videos.find({ where: { language }, order: { createdAt: 'ASC' } });
  }

  /** Adds the video, or replaces what the admin set for it before. */
  async save(id: string, dto: LibraryVideoDto) {
    if (!YOUTUBE_ID.test(id)) throw new BadRequestException('Mã video YouTube không đúng.');
    return this.videos.save(
      this.videos.create({
        id,
        language: dto.language ?? 'en',
        title: dto.title.trim(),
        series: (dto.series ?? '').trim(),
        level: dto.level,
        seconds: dto.seconds ?? 0,
        hidden: dto.hidden ?? false,
      }),
    );
  }

  async remove(id: string) {
    const row = await this.videos.findOneBy({ id });
    if (!row) throw new NotFoundException('Không có thay đổi nào cho video này.');
    await this.videos.remove(row);
    return { success: true };
  }
}
