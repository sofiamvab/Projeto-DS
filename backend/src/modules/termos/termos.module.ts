import { Module } from '@nestjs/common';
import { TermosController } from './termos.controller';
import { TermosService } from './termos.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TermosController],
  providers: [TermosService],
})
export class TermosModule {}
