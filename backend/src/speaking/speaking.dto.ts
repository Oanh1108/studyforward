import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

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
}

export class SessionProgressDto {
  @IsInt() @Min(0) @Max(100_000) newIndex!: number;
}
