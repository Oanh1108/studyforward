import { IsInt, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Transform } from 'class-transformer';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class BoardNameDto {
  @Transform(trim) @IsString() @IsNotEmpty({ message: 'Tên bảng không được để trống.' }) @MaxLength(255, { message: 'Tên bảng tối đa 255 ký tự.' }) name!: string;
}

export class BoardDataDto {
  @IsObject() data!: Record<string, unknown>;
  /** The version the client last saw. When given, it must still be the current one, otherwise someone else saved in between. */
  @IsOptional() @IsInt() @Min(0) version?: number;
}
