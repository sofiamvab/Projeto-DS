import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, ValidateIf } from 'class-validator';
import { CriarProdutoDto } from './criar-produto.dto';

export class AtualizarProdutoDto extends PartialType(CriarProdutoDto, {
  skipNullProperties: false,
}) {
  @ApiPropertyOptional({ example: false })
  @ValidateIf((_objeto, valor: unknown) => valor !== undefined)
  @IsBoolean()
  ativo?: boolean;
}
