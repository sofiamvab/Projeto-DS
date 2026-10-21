import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CriarEstoqueDto {
  @ApiProperty({ example: 'Almoxarifado Central' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nome!: string;

  @ApiPropertyOptional({
    type: String,
    example: 'Materiais de expediente',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  descricao?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: 'Bloco A, sala 10',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  localizacao?: string | null;
}
