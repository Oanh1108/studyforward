import { ArrayMaxSize, IsArray, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class RecordScoreDto {
  @IsOptional() @IsString() @MaxLength(200) itemKey?: string;
  @IsOptional() @IsNumber() score?: number;
}

export class ImportProgressDto {
  /** Each item is checked by the service; this only bounds how many there can be. */
  @IsOptional() @IsArray() @ArrayMaxSize(10_000) items?: unknown[];
}
