import {
  IsInt,
  IsNotEmpty,
  IsDateString,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class ItemEmprestimoDto {
  @IsInt()
  @IsNotEmpty()
  bemId: number;
}

export class CriarEmprestimoDto {
  @IsInt()
  @IsNotEmpty()
  tomadorId: number;

  @IsDateString()
  @IsNotEmpty()
  dataPrevistaDevolucao: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ItemEmprestimoDto)
  itens: ItemEmprestimoDto[];
}
