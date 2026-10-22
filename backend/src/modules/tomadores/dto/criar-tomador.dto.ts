import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import { TipoVinculo } from '../../../generated/prisma/client';

export class CriarTomadorDto {
  @IsNotEmpty()
  @IsString()
  nome: string;

  @IsNotEmpty()
  @IsEnum(TipoVinculo)
  tipoVinculo: TipoVinculo;

  @ValidateIf((o: CriarTomadorDto) => o.tipoVinculo !== TipoVinculo.ALUNO)
  @IsNotEmpty({
    message: 'Siape é obrigatório para servidores e terceirizados.',
  })
  @IsString()
  siape?: string;

  @ValidateIf((o: CriarTomadorDto) => o.tipoVinculo === TipoVinculo.ALUNO)
  @IsNotEmpty({ message: 'CPF é obrigatório para alunos.' })
  @IsString()
  cpf?: string;

  @ValidateIf((o: CriarTomadorDto) => o.tipoVinculo === TipoVinculo.ALUNO)
  @IsNotEmpty({ message: 'Curso é obrigatório para alunos.' })
  @IsString()
  curso?: string;

  @ValidateIf((o: CriarTomadorDto) => o.tipoVinculo !== TipoVinculo.ALUNO)
  @IsNotEmpty({
    message: 'Lotação é obrigatória para servidores e terceirizados.',
  })
  @IsString()
  lotacao?: string;

  @ValidateIf((o: CriarTomadorDto) => o.tipoVinculo !== TipoVinculo.ALUNO)
  @IsOptional()
  @IsString()
  cargo?: string;

  @IsOptional()
  @IsString()
  telefone?: string;

  @IsOptional()
  @IsString()
  email?: string;
}
