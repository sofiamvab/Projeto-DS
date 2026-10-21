import { Module } from '@nestjs/common';
import { MovimentacoesController } from './movimentacoes.controller';
import { MovimentacoesService } from './movimentacoes.service';
import { SaldosController } from './saldos.controller';

@Module({
  controllers: [MovimentacoesController, SaldosController],
  providers: [MovimentacoesService],
})
export class MovimentacoesModule {}
