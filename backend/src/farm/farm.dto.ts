import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { CROPS, PLOT_COUNT } from './farm.logic.js';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.
const CROP_IDS = CROPS.map((c) => c.id);

export class SlotDto {
  @IsInt()
  @Min(0)
  @Max(PLOT_COUNT - 1)
  slot!: number;
}

export class PlantDto extends SlotDto {
  @IsIn(CROP_IDS)
  cropId!: string;
}

export class CropDto {
  @IsIn(CROP_IDS)
  cropId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  qty?: number;
}
