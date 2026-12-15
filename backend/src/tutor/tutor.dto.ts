import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { COURSE_CODES, type CourseLanguage } from '../common/course-language.js';
import { ATTACHMENT_TYPES, MAX_ATTACHMENTS, MAX_MESSAGES } from './tutor.rules.js';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.

export class TutorFileDto {
  @IsString() @IsNotEmpty() @MaxLength(200) name!: string;
  @IsIn(ATTACHMENT_TYPES, { message: 'Chỉ nhận ảnh PNG, JPG, WEBP, tệp PDF hoặc tệp văn bản.' }) mimeType!: string;
  /** base64; 8 MB of files is about 11 million characters */
  @IsString() @IsNotEmpty() @MaxLength(11_200_000) data!: string;
}

export class TutorChatDto {
  /** The course the learner is in; English when left out. */
  @IsOptional() @IsIn(COURSE_CODES) language?: CourseLanguage;

  /** Absent to start a new conversation. */
  @IsOptional() @IsUUID() conversationId?: string;

  @IsOptional() @IsString() @MaxLength(4000) text?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(MAX_ATTACHMENTS) @ValidateNested({ each: true }) @Type(() => TutorFileDto)
  files?: TutorFileDto[];

  /** Answer the learner's last message again. */
  @IsOptional() @IsBoolean() regenerate?: boolean;

  /** Replace the learner's message at this position, dropping everything after it. */
  @IsOptional() @IsInt() @Min(0) @Max(MAX_MESSAGES) editIndex?: number;
}

export class TutorRenameDto {
  @IsString() @IsNotEmpty({ message: 'Tên không được để trống.' }) @MaxLength(120) title!: string;
}
