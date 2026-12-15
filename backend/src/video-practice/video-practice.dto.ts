import { ArrayMaxSize, IsArray, IsObject, IsOptional, IsString } from 'class-validator';

export const MAX_LINES = 2000;

export class SaveMarksDto {
  @IsObject()
  reads: Record<string, unknown>;

  @IsArray()
  @ArrayMaxSize(MAX_LINES)
  @IsString({ each: true })
  hard: string[];

  @IsOptional()
  @IsObject()
  fill?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  quiz?: Record<string, unknown> | null;
}
