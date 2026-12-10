import { IsIn, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.

export class EvaluateSummaryDto {
  @IsString() @MaxLength(60_000) transcript!: string;
  @IsString() @MaxLength(10_000) summary!: string;
  @IsOptional() @IsIn(['vi', 'en']) language?: 'vi' | 'en';
  @IsOptional() @IsString() @MaxLength(300) title?: string;
}

export class SaveVideoLessonDto {
  @IsString() @MaxLength(32) youtubeVideoId!: string;
  @IsString() @MaxLength(300) title!: string;
  @IsString() @MaxLength(1_000_000) transcriptData!: string;
  @IsOptional() @IsNumber() @Min(0) @Max(100_000) scoreCorrect?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100_000) scoreTotal?: number;
}
