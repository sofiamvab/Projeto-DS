import { Module } from '@nestjs/common';
import { EstoquesMinimosController } from './estoques-minimos.controller';
import { EstoquesMinimosService } from './estoques-minimos.service';

@Module({
  controllers: [EstoquesMinimosController],
  providers: [EstoquesMinimosService],
})
export class EstoquesMinimosModule {}
