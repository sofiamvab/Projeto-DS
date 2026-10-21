import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CriarGrupoDto {
  @ApiProperty({ example: 'Almoxarifes' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nome!: string;

  @ApiPropertyOptional({ example: 'Equipe do Almoxarifado Central' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  descricao?: string;
}
