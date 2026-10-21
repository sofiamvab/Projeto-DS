import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class DefinirEstoqueMinimoDto {
  @ApiProperty({
    type: 'integer',
    example: 10,
    minimum: 0,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  quantidadeMinima!: number;
}
