import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { TipoVinculo } from '../../../generated/prisma/client';

export const limparTexto = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

// Para campos opcionais que o banco aceita nulos e que a tela precisa poder
// limpar: em branco vira `null` ("apague"), e não `undefined` ("não mexi").
// O formulário envia Record<string, string>, então um campo limpo chega como
// "" — com `undefined` o Prisma ignorava o campo e a edição falhava calada.
export const limparTextoAnulavel = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

export class CriarTomadorDto {
  @Transform(limparTexto)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nome!: string;
  @IsEnum(TipoVinculo) tipoVinculo!: TipoVinculo;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\D/g, '') || undefined : value,
  )
  @IsOptional()
  @Matches(/^\d{11}$/, { message: 'CPF deve conter 11 dígitos.' })
  cpf?: string;
  @Transform(limparTexto)
  @IsOptional()
  @IsString()
  @MaxLength(30)
  siape?: string;
  @Transform(limparTexto)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  curso?: string;
  @Transform(limparTexto)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  lotacao?: string;
  @Transform(limparTexto)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  cargo?: string;
  @Transform(limparTexto)
  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefone?: string;
  @Transform(limparTexto)
  @IsOptional()
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(200)
  email?: string;
}
