import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional } from 'class-validator';

export class LeaderboardVisibilityDto {
  @IsOptional() @IsBoolean() hidden?: boolean;
}

export class PresenceDto {
  @IsOptional() @IsBoolean() studying?: boolean;
}

/** The controller clamps these to small ranges; this only makes sure they are numbers. */
export class ActivityDto {
  @IsOptional() @Type(() => Number) @IsNumber() minutes?: number;
  @IsOptional() @Type(() => Number) @IsNumber() xp?: number;
  @IsOptional() @Type(() => Number) @IsNumber() wordsCount?: number;
}
