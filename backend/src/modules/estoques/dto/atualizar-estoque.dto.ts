import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, ValidateIf } from 'class-validator';
import { CriarEstoqueDto } from './criar-estoque.dto';

export class AtualizarEstoqueDto extends PartialType(CriarEstoqueDto, {
  skipNullProperties: false,
}) {
  @ApiPropertyOptional({ example: false })
  @ValidateIf((_objeto, valor: unknown) => valor !== undefined)
  @IsBoolean()
  ativo?: boolean;
}
