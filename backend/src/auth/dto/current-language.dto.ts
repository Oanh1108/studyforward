import { IsString, MaxLength } from 'class-validator';

export class CurrentLanguageDto {
  @IsString() @MaxLength(10) language!: string;
}
