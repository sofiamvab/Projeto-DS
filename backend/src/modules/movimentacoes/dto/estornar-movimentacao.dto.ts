import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class EstornarMovimentacaoDto {
  @ApiProperty({
    example: 'Quantidade digitada errada',
    description: 'Por que a movimentação está sendo desfeita',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  motivo!: string;
}
