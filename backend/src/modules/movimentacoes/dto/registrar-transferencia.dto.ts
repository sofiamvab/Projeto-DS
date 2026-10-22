import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';
import { RegistrarSaidaDto } from './registrar-saida.dto';

// Mesmos campos da saída, mais o estoque que recebe (ESCOPO 5.3).
export class RegistrarTransferenciaDto extends RegistrarSaidaDto {
  @ApiProperty({ example: 2, minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  estoqueDestinoId!: number;
}
