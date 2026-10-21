import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { TipoMovimentacao } from '../../../generated/prisma/client';

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export class ListarMovimentacoesDto {
  @ApiPropertyOptional({ enum: TipoMovimentacao })
  @IsOptional()
  @IsEnum(TipoMovimentacao)
  tipo?: TipoMovimentacao;

  @ApiPropertyOptional({ minimum: 1, maximum: 2147483647 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  produtoId?: number;

  @ApiPropertyOptional({
    example: '2026-10-01',
    description: 'Primeiro dia do período (aaaa-mm-dd, fuso de Recife)',
  })
  @IsOptional()
  @Matches(DIA, { message: 'de deve estar no formato aaaa-mm-dd' })
  @IsDateString({ strict: true })
  de?: string;

  @ApiPropertyOptional({
    example: '2026-10-31',
    description:
      'Último dia do período, inclusivo (aaaa-mm-dd, fuso de Recife)',
  })
  @IsOptional()
  @Matches(DIA, { message: 'ate deve estar no formato aaaa-mm-dd' })
  @IsDateString({ strict: true })
  ate?: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  pagina?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 200, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limite?: number;
}
