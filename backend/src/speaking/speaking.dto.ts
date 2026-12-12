import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { LANGUAGE_NAMES, LEVELS, TOPICS } from './speaking.rules.js';

export class SeedPromptsDto {
  @IsString() @MaxLength(200) topic!: string;
  @IsString() @MaxLength(30) level!: string;
  @IsOptional() @IsString() @MaxLength(10) language?: string;
}

export class TranscribeDto {
  /** Recorded audio as base64; a few minutes of speech is well under this. */
  @IsString() @MaxLength(40_000_000) audioBase64!: string;
  @IsString() @MaxLength(100) mimeType!: string;
  @IsOptional() @IsString() @MaxLength(10) language?: string;
  /** The message the speaker is answering: a hint for words that sound alike. */
  @IsOptional() @IsString() @MaxLength(1000) context?: string;
}

export class SessionProgressDto {
  @IsInt() @Min(0) @Max(100_000) newIndex!: number;
}

/** One speaking sentence, written by an admin. */
export class PromptDto {
  @IsIn([...TOPICS], { message: 'Chủ đề không hợp lệ.' }) topic!: string;
  @IsIn([...LEVELS], { message: 'Trình độ không hợp lệ.' }) level!: string;
  @IsOptional() @IsIn(Object.keys(LANGUAGE_NAMES)) language?: string;
  @IsString() @IsNotEmpty({ message: 'Chưa nhập câu.' }) @MaxLength(500) sentence!: string;
  @IsOptional() @IsString() @MaxLength(500) ipa?: string;
  @IsOptional() @IsString() @MaxLength(500) meaningVi?: string;
  @IsOptional() @IsString() @MaxLength(500) hint?: string;
  /** Empty for no recording. */
  @IsOptional() @IsString() @MaxLength(1000) audioUrl?: string;
  /** Brings back a hidden built-in sentence (or hides it). */
  @IsOptional() @IsBoolean() disabled?: boolean;
}
