import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './modules/auth/auth.module';
import { EstoquesModule } from './modules/estoques/estoques.module';
import { GruposModule } from './modules/grupos/grupos.module';
import { HealthModule } from './modules/health/health.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    HealthModule,
    UsuariosModule,
    GruposModule,
    EstoquesModule,
  ],
})
export class AppModule {}
