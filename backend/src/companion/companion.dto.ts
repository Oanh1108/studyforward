import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { CHARACTER_PRESETS, OUTFIT_SLOTS, PET_KINDS } from './companion.catalog.js';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.

const trimmed = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateCompanionDto {
  @IsIn(CHARACTER_PRESETS)
  preset!: string;

  @Transform(trimmed)
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  name!: string;
}

export class RenameDto {
  @IsIn(['character', 'pet'])
  target!: 'character' | 'pet';

  @Transform(trimmed)
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  name!: string;
}

export class BuyDto {
  @IsString()
  @MaxLength(40)
  itemId!: string;

  /** Only food can be bought in bulk; clothes are one each. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  qty?: number;
}

export class AdoptPetDto {
  @IsIn(PET_KINDS)
  kind!: string;

  @Transform(trimmed)
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  name!: string;
}

export class EquipDto {
  @IsIn(OUTFIT_SLOTS)
  slot!: string;

  /** Missing or null takes whatever is in that slot off. */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  itemId?: string | null;
}

export class FeedDto {
  @IsIn(['character', 'pet'])
  target!: 'character' | 'pet';

  @IsString()
  @MaxLength(40)
  foodId!: string;
}
