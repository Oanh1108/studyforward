import { Type } from 'class-transformer';
import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { MAX_TEXT, MESSAGE_FILE_TYPES } from './messaging.rules.js';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.

export class MessageFileDto {
  @IsString() @IsNotEmpty() @MaxLength(200) name!: string;
  @IsIn(MESSAGE_FILE_TYPES, { message: 'Chỉ nhận ảnh PNG, JPG, WEBP, tệp PDF hoặc tệp văn bản.' }) mimeType!: string;
  /** base64; 8 MB is about 11 million characters */
  @IsString() @IsNotEmpty() @MaxLength(11_200_000, { message: 'Tệp tối đa 8 MB.' }) data!: string;
}

export class SendMessageDto {
  @IsOptional() @IsString() @MaxLength(MAX_TEXT) text?: string;

  @IsOptional() @ValidateNested() @Type(() => MessageFileDto) file?: MessageFileDto;
}

export class FriendRequestDto {
  @IsEmail({}, { message: 'Email chưa đúng.' }) @MaxLength(200) email!: string;
}

export class AnnouncementDto {
  @IsString() @IsNotEmpty({ message: 'Thông báo đang trống.' }) @MaxLength(MAX_TEXT) text!: string;
}
