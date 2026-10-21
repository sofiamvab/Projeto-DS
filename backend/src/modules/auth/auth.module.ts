import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { PermissaoEstoqueGuard } from './permissao-estoque.guard';
import { PermissoesEstoqueService } from './permissoes-estoque.service';
import { TokenService } from './token.service';

// Global: qualquer módulo usa @PermissaoEstoque() e injeta o
// PermissoesEstoqueService sem precisar importar este módulo.
@Global()
@Module({
  imports: [UsuariosModule],
  controllers: [AuthController],
  providers: [
    TokenService,
    PermissoesEstoqueService,
    PermissaoEstoqueGuard,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [PermissoesEstoqueService, PermissaoEstoqueGuard],
})
export class AuthModule {}
