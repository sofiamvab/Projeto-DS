import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { mergeMap } from 'rxjs';
import { PrismaService } from './prisma.service';
import type { RequisicaoAutenticada } from '../modules/auth/usuario-autenticado';
@Injectable()
export class AuditoriaInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditoriaInterceptor.name);
  constructor(private readonly prisma: PrismaService) {}
  intercept(contexto: ExecutionContext, next: CallHandler) {
    const req = contexto.switchToHttp().getRequest<RequisicaoAutenticada>();
    if (!req.usuario || ['GET', 'HEAD', 'OPTIONS'].includes(req.method))
      return next.handle();
    const usuarioId = req.usuario.id;
    return next.handle().pipe(
      mergeMap(async (resultado) => {
        try {
          await this.prisma.auditoria.create({
            data: { usuarioId, metodo: req.method, caminho: req.path },
          });
        } catch {
          this.logger.error('Falha ao registrar auditoria da operação.');
        }
        return resultado as unknown;
      }),
    );
  }
}
