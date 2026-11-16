import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditoriaInterceptor } from './prisma/auditoria.interceptor';
import { OperacoesModule } from './modules/operacoes/operacoes.module';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './modules/auth/auth.module';
import { CategoriasModule } from './modules/categorias/categorias.module';
import { EstoquesModule } from './modules/estoques/estoques.module';
import { EstoquesMinimosModule } from './modules/estoques-minimos/estoques-minimos.module';
import { GruposModule } from './modules/grupos/grupos.module';
import { HealthModule } from './modules/health/health.module';
import { MovimentacoesModule } from './modules/movimentacoes/movimentacoes.module';
import { ProdutosModule } from './modules/produtos/produtos.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';
import { PrismaModule } from './prisma/prisma.module';
import { TomadoresModule } from './modules/tomadores/tomadores.module';
import { TermosModule } from './modules/termos/termos.module';
import { SegurancaModule } from './modules/seguranca/seguranca.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Antes do AuthModule: o limite por IP vale inclusive para quem não tem
    // token, que é justamente quem mais tenta.
    SegurancaModule,
    PrismaModule,
    AuthModule,
    HealthModule,
    UsuariosModule,
    GruposModule,
    EstoquesModule,
    CategoriasModule,
    ProdutosModule,
    EstoquesMinimosModule,
    MovimentacoesModule,
    TomadoresModule,
    TermosModule,
    OperacoesModule,
  ],
  providers: [{ provide: APP_INTERCEPTOR, useClass: AuditoriaInterceptor }],
})
export class AppModule {}
