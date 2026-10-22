import { PartialType } from '@nestjs/swagger';
import { CriarTomadorDto } from './criar-tomador.dto';

export class AtualizarTomadorDto extends PartialType(CriarTomadorDto) {}
