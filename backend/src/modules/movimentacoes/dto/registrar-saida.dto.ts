import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class RegistrarSaidaDto {
  @ApiProperty({ example: 1, minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  produtoId!: number;

  @ApiProperty({ example: 5, minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  quantidade!: number;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    example: '2026-10-21T09:30:00-03:00',
    description: 'Quando aconteceu; padrão: agora. Não pode ser no futuro.',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  dataHora?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Entregue à Secretaria',
    nullable: true,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(500)
  observacao?: string | null;
}
