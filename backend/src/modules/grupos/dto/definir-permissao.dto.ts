import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { NivelPermissao } from '../../../generated/prisma/client';

export class DefinirPermissaoDto {
  @ApiProperty({ enum: NivelPermissao, example: NivelPermissao.GERENCIAR })
  @IsEnum(NivelPermissao)
  nivel!: NivelPermissao;
}
