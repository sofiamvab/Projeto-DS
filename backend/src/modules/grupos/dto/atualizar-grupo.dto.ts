import { PartialType } from '@nestjs/swagger';
import { CriarGrupoDto } from './criar-grupo.dto';

export class AtualizarGrupoDto extends PartialType(CriarGrupoDto) {}
