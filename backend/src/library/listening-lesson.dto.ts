import { IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { COURSE_CODES, type CourseLanguage } from '../common/course-language.js';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.

const HTTPS = /^https:\/\/\S+$/i;

export class ListeningLessonDto {
  /** The course it is added to; English when left out. */
  @IsOptional()
  @IsIn(COURSE_CODES)
  language?: CourseLanguage;

  @IsString() @IsNotEmpty({ message: 'Chưa đặt tên bài.' }) @MaxLength(200) title!: string;
  @IsOptional() @IsString() @MaxLength(100) category?: string;
  @IsOptional() @IsIn(['A1', 'A2', 'B1', 'B2', 'C1']) level?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsString() @Matches(HTTPS, { message: 'Link audio phải bắt đầu bằng https://' }) @MaxLength(1000) audioUrl!: string;
  @IsOptional() @IsString() @MaxLength(60_000) transcript?: string;
  /** Empty or missing for no file. */
  @IsOptional() @IsString() @MaxLength(1000) fileUrl?: string;
  @IsOptional() @IsString() @MaxLength(200) fileName?: string;
}
