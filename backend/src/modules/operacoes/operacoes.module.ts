import { Module } from '@nestjs/common';
import { MovimentacoesModule } from '../movimentacoes/movimentacoes.module';
import { OperacoesController } from './operacoes.controller';
import { OperacoesService } from './operacoes.service';
@Module({
  imports: [MovimentacoesModule],
  controllers: [OperacoesController],
  providers: [OperacoesService],
  exports: [OperacoesService],
})
export class OperacoesModule {}
