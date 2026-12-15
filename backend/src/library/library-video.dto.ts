import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { COURSE_CODES, type CourseLanguage } from '../common/course-language.js';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.

export class LibraryVideoDto {
  /** The course it is added to; English when left out. */
  @IsOptional()
  @IsIn(COURSE_CODES)
  language?: CourseLanguage;

  @IsString() @IsNotEmpty({ message: 'Chưa đặt tên video.' }) @MaxLength(200) title!: string;
  @IsOptional() @IsString() @MaxLength(100) series?: string;
  @IsIn(['A1', 'A2', 'B1', 'B2', 'C1'], { message: 'Trình độ không hợp lệ.' }) level!: string;
  @IsOptional() @IsInt() @Min(0) @Max(86_400) seconds?: number;
  @IsOptional() @IsBoolean() hidden?: boolean;
}
