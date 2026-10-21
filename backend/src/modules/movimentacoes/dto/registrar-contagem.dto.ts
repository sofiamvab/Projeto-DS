import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

// Sem `dataHora`: a diferença é calculada contra o saldo atual.
export class RegistrarContagemDto {
  @ApiProperty({ example: 1, minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  produtoId!: number;

  @ApiProperty({
    example: 18,
    minimum: 0,
    maximum: 2147483647,
    description: 'Quantidade encontrada na conferência física',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  quantidadeContada!: number;

  @ApiPropertyOptional({
    type: String,
    example: 'Conferência mensal',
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
