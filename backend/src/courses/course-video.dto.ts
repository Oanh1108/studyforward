import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { COURSE_CODES, type CourseLanguage } from '../common/course-language.js';

import { VIDEO_KINDS, type VideoKind } from './course-video.entity.js';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.

export class CourseVideoDto {
  /** The course it is added to; English when left out. */
  @IsOptional()
  @IsIn(COURSE_CODES)
  language?: CourseLanguage;

  @IsString()
  @IsNotEmpty({ message: 'Chưa đặt tên video.' })
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsIn(VIDEO_KINDS)
  kind?: VideoKind;

  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập tên đề hoặc chủ đề.' })
  @MaxLength(100)
  testName!: string;

  @IsInt()
  @Min(0)
  @Max(7)
  part!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  /** A YouTube link or video id. */
  @IsOptional()
  @IsString()
  @MaxLength(300)
  youtube?: string;

  /** The https address of a video file. */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  fileUrl?: string;

  /** The https address of a cover picture; empty for none. */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  coverUrl?: string;

  /** The video's length, when the form's player could read it. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(86400)
  durationSeconds?: number;
}

export class ProgressDto {
  @IsInt()
  @Min(0)
  @Max(86400)
  positionSeconds!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(86400)
  durationSeconds?: number;
}

export class WatchedDto {
  @IsBoolean()
  watched!: boolean;
}

export class PlaylistAccessDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  testName!: string;

  /** 0 means every account (a public playlist). */
  @IsInt()
  @Min(0)
  userId!: number;

  @IsBoolean()
  allowed!: boolean;
}

/** The same grant or withdrawal for several playlists at once. */
export class BulkPlaylistAccessDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(100, { each: true })
  testNames!: string[];

  /** 0 means every account (public). */
  @IsInt()
  @Min(0)
  userId!: number;

  @IsBoolean()
  allowed!: boolean;
}
