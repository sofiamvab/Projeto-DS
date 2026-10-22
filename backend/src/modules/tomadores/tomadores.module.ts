import { Module } from '@nestjs/common';
import { TomadoresController } from './tomadores.controller';
import { TomadoresService } from './tomadores.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TomadoresController],
  providers: [TomadoresService],
  exports: [TomadoresService],
})
export class TomadoresModule {}
