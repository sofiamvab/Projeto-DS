import { PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { SituacaoBem } from '../../generated/prisma/client';
import {
  limparTexto,
  limparTextoAnulavel,
} from '../tomadores/dto/criar-tomador.dto';

export class CriarBemDto {
  @IsInt() @Min(1) produtoId!: number;
  @IsInt() @Min(1) estoqueId!: number;
  // Identificadores do bem (ESCOPO 4): um dos dois é obrigatório, e os dois
  // aceitam nulo no banco. Em branco vira `null` para que a edição consiga
  // apagá-los de verdade — quem barra ficar sem nenhum é o service.
  @Transform(limparTextoAnulavel)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tombamento?: string | null;
  @Transform(limparTextoAnulavel)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  numeroSerie?: string | null;
  @IsOptional() @IsString() @MaxLength(200) localizacao?: string;
  @IsOptional() @IsString() @MaxLength(100) codigoUnidadeSipac?: string;
  @IsOptional() @IsString() @MaxLength(200) unidadeAdministrativa?: string;
  @IsOptional() @IsString() @MaxLength(200) responsavelDireto?: string;
  @IsOptional() @IsEnum(SituacaoBem) situacao?: SituacaoBem;
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  setorProprietario?: string;
  @IsOptional() @IsString() @MaxLength(1000) observacoes?: string;
}
export class AtualizarBemDto extends PartialType(CriarBemDto) {}
export class CriarEmprestimoDto {
  @IsInt() @Min(1) estoqueId!: number;
  @IsInt() @Min(1) tomadorId!: number;
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  bemIds!: number[];
  @IsOptional() @IsDateString() prazoDevolucao?: string | null;
  @IsOptional() @IsString() @MaxLength(1000) observacoes?: string;
}
export class DevolverDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  itemIds!: number[];
  @Transform(limparTexto)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  estadoDevolucao!: string;
  @IsOptional() @IsString() @MaxLength(1000) observacao?: string;
}
export class ListarOperacoesDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) estoqueId?: number;
}
export class ConfiguracaoDto {
  @IsInt() @Min(1) @Max(365) prazoPadraoDias!: number;
  @Transform(limparTexto)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  unidadeAcautelamento!: string;
  @IsBoolean() alertasAtivos!: boolean;
}
