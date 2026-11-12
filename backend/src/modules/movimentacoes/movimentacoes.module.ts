import { Module } from '@nestjs/common';
import { AlertasController } from './alertas.controller';
import { MovimentacoesController } from './movimentacoes.controller';
import { MovimentacoesService } from './movimentacoes.service';
import { SaldosController } from './saldos.controller';

@Module({
  controllers: [MovimentacoesController, SaldosController, AlertasController],
  providers: [MovimentacoesService],
  exports: [MovimentacoesService],
})
export class MovimentacoesModule {}
