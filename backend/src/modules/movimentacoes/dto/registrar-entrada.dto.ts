import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { RegistrarSaidaDto } from './registrar-saida.dto';

// Mesmos campos da saída, mais nota fiscal e fornecedor (ESCOPO 5.3).
export class RegistrarEntradaDto extends RegistrarSaidaDto {
  @ApiPropertyOptional({
    type: String,
    example: '000123',
    nullable: true,
    description: 'Obrigatório na categoria Água mineral',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(100)
  notaFiscal?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: 'Distribuidora de exemplo',
    nullable: true,
    description: 'Obrigatório na categoria Água mineral',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(200)
  fornecedor?: string | null;
}
