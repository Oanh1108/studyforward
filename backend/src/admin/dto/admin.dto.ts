import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { UserRole } from '../../users/user.entity.js';
import { CourseType } from '../../vocabulary/vocabulary.entity.js';

export class SetUserLockDto {
  @IsBoolean({ message: 'isLocked phải là true hoặc false' })
  isLocked: boolean;
}

export class ChangeUserRoleDto {
  @IsEnum(UserRole, { message: 'Vai trò không hợp lệ (chỉ nhận admin hoặc user)' })
  role: UserRole;
}

/** Fields shared by creating and editing a shared curriculum word; every text is bounded. */
class CurriculumWordFields {
  @IsOptional() @IsEnum(CourseType) course?: CourseType;
  @IsOptional() @IsString() @MaxLength(10) language?: string;
  @IsOptional() @IsString() @MaxLength(200) reading?: string;
  @IsOptional() @IsString() @MaxLength(200) ipa?: string;
  @IsOptional() @IsString() @MaxLength(200) pinyin?: string;
  @IsOptional() @IsString() @MaxLength(200) kana?: string;
  @IsOptional() @IsString() @MaxLength(200) romaji?: string;
  @IsOptional() @IsString() @MaxLength(200) romaja?: string;
  @IsOptional() @IsString() @MaxLength(200) thaiReading?: string;
  @IsOptional() @IsString() @MaxLength(60) partOfSpeech?: string;
  @IsOptional() @IsString() @MaxLength(1000) exampleEn?: string;
  @IsOptional() @IsString() @MaxLength(1000) exampleVi?: string;
}

export class CreateCurriculumWordDto extends CurriculumWordFields {
  @IsString() @IsNotEmpty({ message: 'Từ vựng không được để trống' }) @MaxLength(200) word: string;
  @IsString() @IsNotEmpty({ message: 'Nghĩa không được để trống' }) @MaxLength(500) meaning: string;
  @IsString() @IsNotEmpty({ message: 'Chủ đề không được để trống' }) @MaxLength(100) topic: string;
}

export class UpdateCurriculumWordDto extends CurriculumWordFields {
  @IsOptional() @IsString() @IsNotEmpty({ message: 'Từ vựng không được để trống' }) @MaxLength(200) word?: string;
  @IsOptional() @IsString() @IsNotEmpty({ message: 'Nghĩa không được để trống' }) @MaxLength(500) meaning?: string;
  @IsOptional() @IsString() @IsNotEmpty({ message: 'Chủ đề không được để trống' }) @MaxLength(100) topic?: string;
}
