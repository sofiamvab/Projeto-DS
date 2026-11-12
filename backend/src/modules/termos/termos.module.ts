import { Module } from '@nestjs/common';
import { OperacoesModule } from '../operacoes/operacoes.module';
import { TermosController } from './termos.controller';
import { TermosService } from './termos.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule, OperacoesModule],
  controllers: [TermosController],
  providers: [TermosService],
})
export class TermosModule {}
