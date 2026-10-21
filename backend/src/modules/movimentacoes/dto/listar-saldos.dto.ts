import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ListarSaldosDto {
  @ApiPropertyOptional({ description: 'Busca por descrição ou código' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  busca?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 2147483647 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  categoriaId?: number;
}
