import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { COURSE_CODES, type CourseLanguage } from '../common/course-language.js';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.

export class ScenarioDto {
  /** The course it is added to; English when left out. */
  @IsOptional()
  @IsIn(COURSE_CODES)
  language?: CourseLanguage;

  @IsString() @IsNotEmpty({ message: 'Chưa nhập tên tiếng Anh.' }) @MaxLength(100) tag!: string;
  @IsString() @IsNotEmpty({ message: 'Chưa nhập tên tình huống.' }) @MaxLength(100) title!: string;
  @IsOptional() @IsString() @MaxLength(300) description?: string;
  @IsIn(['A2', 'B1', 'B2']) level!: 'A2' | 'B1' | 'B2';
  @IsString() @IsNotEmpty({ message: 'Chưa nhập vai của AI (tiếng Việt).' }) @MaxLength(100) roleLabel!: string;
  @IsString() @IsNotEmpty({ message: 'Chưa nhập vai của AI (tiếng Anh).' }) @MaxLength(300) aiRole!: string;
  @IsString() @IsNotEmpty({ message: 'Chưa nhập vai của người học.' }) @MaxLength(300) userRole!: string;
  @IsString() @IsNotEmpty({ message: 'Chưa nhập bối cảnh.' }) @MaxLength(300) setting!: string;
  @IsArray() @ArrayMinSize(3) @ArrayMaxSize(3) @IsString({ each: true }) @IsNotEmpty({ each: true, message: 'Cần đủ 3 mục tiêu.' }) @MaxLength(150, { each: true }) goals!: [string, string, string];
}
