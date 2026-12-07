import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.

export class CourseVideoDto {
  @IsString()
  @IsNotEmpty({ message: 'Chưa đặt tên video.' })
  @MaxLength(200)
  title!: string;

  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập tên đề.' })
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
}

export class WatchedDto {
  @IsBoolean()
  watched!: boolean;
}
