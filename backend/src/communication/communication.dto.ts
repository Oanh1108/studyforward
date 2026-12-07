import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { SCENARIOS } from './communication.scenarios.js';

// Every field needs a decorator: the app's ValidationPipe uses `whitelist`, which silently removes any without one.

export class ChatMessageDto {
  @IsIn(['user', 'model'])
  role!: 'user' | 'model';

  @IsString()
  @MaxLength(1000)
  text!: string;
}

export class ChatRequestDto {
  @IsIn(Object.keys(SCENARIOS), { message: 'Tình huống không tồn tại.' })
  scenarioId!: string;

  /** The conversation so far, oldest first, ending with the learner's new message (empty to get the greeting). */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => ChatMessageDto)
  messages?: ChatMessageDto[];
}

export interface ChatSuggestion {
  en: string;
  vi: string;
}

export interface ChatVocabulary {
  word: string;
  ipa: string;
  meaning: string;
}

export interface ChatResponseDto {
  reply: string;
  replyVi: string;
  suggestions: ChatSuggestion[];
  vocabulary: ChatVocabulary[];
  feedback: { correction: string; tip: string };
  /** Which of the scenario's three goals (0-2) the learner has reached. */
  goalsDone: number[];
  /** XP this message earned (0 for the greeting or once the day's limit is reached). */
  xpEarned: number;
}
