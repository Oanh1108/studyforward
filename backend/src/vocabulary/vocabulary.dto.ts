import { Type } from 'class-transformer';
import { Allow, ArrayMaxSize, IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.
// Limits are well above what the app sends; they only stop a request from storing megabytes in one field.

export class CreateFolderDto {
  @IsString() @MaxLength(200) name!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsString() @MaxLength(50) color?: string;
  @IsOptional() @IsString() @MaxLength(10) language?: string;
}

export class UpdateFolderDto {
  @IsOptional() @IsString() @MaxLength(200) name?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsString() @MaxLength(50) color?: string;
  @IsOptional() @IsString() @MaxLength(10) language?: string;
}

export class CustomWordDto {
  @IsOptional() @IsString() @MaxLength(200) listName?: string;
  @IsString() @MaxLength(300) word!: string;
  @IsOptional() @IsString() @MaxLength(1000) meaning?: string;
  @IsOptional() @IsString() @MaxLength(2000) example?: string;
}

export class UpdateCustomWordDto {
  @IsOptional() @IsString() @MaxLength(300) word?: string;
  @IsOptional() @IsString() @MaxLength(1000) meaning?: string;
  @IsOptional() @IsString() @MaxLength(2000) example?: string;
}

export class CustomWordItemDto {
  @IsString() @MaxLength(300) word!: string;
  @IsOptional() @IsString() @MaxLength(1000) meaning?: string;
  @IsOptional() @IsString() @MaxLength(2000) example?: string;
}

export class CustomWordsBulkDto {
  @IsOptional() @IsString() @MaxLength(200) listName?: string;
  @IsArray()
  @ArrayMaxSize(5000)
  @ValidateNested({ each: true })
  @Type(() => CustomWordItemDto)
  items!: CustomWordItemDto[];
}

export class RenameListDto {
  @IsString() @MaxLength(200) oldName!: string;
  @IsString() @MaxLength(200) newName!: string;
}

export class MoveWordDto {
  /** A folder id, or null to take the word out of its folder. */
  @IsOptional() @IsInt() targetFolderId?: number | null;
}

export class StudyWordDto {
  @IsOptional() @IsBoolean() remembered?: boolean;
  /** The app sends either a grade name or a number, and the service accepts both. */
  @IsOptional() @Allow() rating?: string | number;
}

export class ReanalyzeApplyDto {
  @IsOptional() @IsArray() @ArrayMaxSize(5000) @IsInt({ each: true }) itemIds?: number[];
}

export class MarkResultDto {
  @IsInt() vocabularyId!: number;
  @IsBoolean() correct!: boolean;
}

export class CustomWordProgressDto {
  @IsOptional() @Type(() => Number) @IsNumber() stage?: number;
  @IsOptional() @Type(() => Number) @IsNumber() intervalDays?: number;
}
