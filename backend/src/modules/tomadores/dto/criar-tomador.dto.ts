import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
<<<<<<< HEAD
import { TipoVinculo } from '@prisma/client';
=======
import { TipoVinculo } from '../../../generated/prisma/client';
>>>>>>> 6929812196c95e04e47937716a87f0c46f8e8660

export class CriarTomadorDto {
  @IsNotEmpty()
  @IsString()
  nome: string;

  @IsNotEmpty()
  @IsEnum(TipoVinculo)
  tipoVinculo: TipoVinculo;

<<<<<<< HEAD
  @ValidateIf((o) => o.tipoVinculo !== TipoVinculo.ALUNO)
=======
  @ValidateIf((o: CriarTomadorDto) => o.tipoVinculo !== TipoVinculo.ALUNO)
>>>>>>> 6929812196c95e04e47937716a87f0c46f8e8660
  @IsNotEmpty({
    message: 'Siape é obrigatório para servidores e terceirizados.',
  })
  @IsString()
  siape?: string;

<<<<<<< HEAD
  @ValidateIf((o) => o.tipoVinculo === TipoVinculo.ALUNO)
=======
  @ValidateIf((o: CriarTomadorDto) => o.tipoVinculo === TipoVinculo.ALUNO)
>>>>>>> 6929812196c95e04e47937716a87f0c46f8e8660
  @IsNotEmpty({ message: 'CPF é obrigatório para alunos.' })
  @IsString()
  cpf?: string;

<<<<<<< HEAD
  @ValidateIf((o) => o.tipoVinculo === TipoVinculo.ALUNO)
=======
  @ValidateIf((o: CriarTomadorDto) => o.tipoVinculo === TipoVinculo.ALUNO)
>>>>>>> 6929812196c95e04e47937716a87f0c46f8e8660
  @IsNotEmpty({ message: 'Curso é obrigatório para alunos.' })
  @IsString()
  curso?: string;

<<<<<<< HEAD
  @ValidateIf((o) => o.tipoVinculo !== TipoVinculo.ALUNO)
=======
  @ValidateIf((o: CriarTomadorDto) => o.tipoVinculo !== TipoVinculo.ALUNO)
>>>>>>> 6929812196c95e04e47937716a87f0c46f8e8660
  @IsNotEmpty({
    message: 'Lotação é obrigatória para servidores e terceirizados.',
  })
  @IsString()
  lotacao?: string;

<<<<<<< HEAD
  @ValidateIf((o) => o.tipoVinculo !== TipoVinculo.ALUNO)
=======
  @ValidateIf((o: CriarTomadorDto) => o.tipoVinculo !== TipoVinculo.ALUNO)
>>>>>>> 6929812196c95e04e47937716a87f0c46f8e8660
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
