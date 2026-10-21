import { Module } from '@nestjs/common';
import { CatalogoGuard } from './catalogo.guard';

@Module({
  providers: [CatalogoGuard],
  exports: [CatalogoGuard],
})
export class CatalogoModule {}
