import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TipoControle } from '../../../generated/prisma/client';

export class CriarProdutoDto {
  @ApiPropertyOptional({ type: String, example: 'A001', nullable: true })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  codigo?: string | null;

  @ApiProperty({ example: 'Papel A4' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  descricao!: string;

  @ApiProperty({ example: 'resma' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  unidade!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  categoriaId!: number;

  @ApiProperty({ enum: TipoControle, example: TipoControle.CONSUMO })
  @IsEnum(TipoControle)
  tipoControle!: TipoControle;

  @ApiPropertyOptional({
    type: String,
    example: 'Marca de exemplo',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  marca?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: 'Modelo de exemplo',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  modelo?: string | null;
}
