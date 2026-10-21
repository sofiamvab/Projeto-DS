import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class ParametrosEstoqueMinimoDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  )
  @IsInt()
  @Min(1)
  @Max(2147483647)
  estoqueId!: number;
}

export class ParametrosProdutoEstoqueMinimoDto extends ParametrosEstoqueMinimoDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  )
  @IsInt()
  @Min(1)
  @Max(2147483647)
  produtoId!: number;
}
