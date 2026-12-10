import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, ValidateNested } from 'class-validator';

export class PlacementAnswerDto {
  @IsInt() questionId!: number;
  @IsInt() selectedAnswerIndex!: number;
}

export class SubmitTestDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => PlacementAnswerDto)
  answers!: PlacementAnswerDto[];
}
