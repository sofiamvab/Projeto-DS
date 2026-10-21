import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TipoControle } from '../../../generated/prisma/client';

export class ListarProdutosDto {
  @ApiPropertyOptional({ description: 'Busca por descrição ou código' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  busca?: string;

  @ApiPropertyOptional({ enum: TipoControle })
  @IsOptional()
  @IsEnum(TipoControle)
  tipoControle?: TipoControle;

  @ApiPropertyOptional({ minimum: 1, maximum: 2147483647 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  categoriaId?: number;

  @ApiPropertyOptional({ type: Boolean, description: 'true ou false' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  ativo?: boolean;
}
