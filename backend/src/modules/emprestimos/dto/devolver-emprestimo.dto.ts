import { IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class DevolverEmprestimoDto {
  @IsInt()
  @IsNotEmpty()
  emprestimoId: number;

  @IsString()
  @IsOptional()
  observacao?: string;
}
