import { Module } from '@nestjs/common';
import { MovimentacoesModule } from '../movimentacoes/movimentacoes.module';
import { DashboardService } from './dashboard.service';
import { OperacoesController } from './operacoes.controller';
import { OperacoesService } from './operacoes.service';
@Module({
  imports: [MovimentacoesModule],
  controllers: [OperacoesController],
  providers: [OperacoesService, DashboardService],
  exports: [OperacoesService],
})
export class OperacoesModule {}
