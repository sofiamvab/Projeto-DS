import {
  Controller,
  Get,
  Post,
  Param,
  ParseIntPipe,
  Res,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { TermosService } from './termos.service';
import { UsuarioAtual } from '../auth/usuario-atual.decorator';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
@ApiTags('termos')
@Controller('termos')
export class TermosController {
  constructor(private readonly termos: TermosService) {}
  @Get(':id/pdf')
  async baixar(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() u: UsuarioAutenticado,
    @Res() res: Response,
  ) {
    const buffer = await this.termos.gerarPdf(id, u);
    res
      .set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline; filename="termo-' + id + '.pdf"',
        'Cache-Control': 'no-store',
      })
      .end(buffer);
  }
  @Post(':id/upload')
  @UseInterceptors(
    FileInterceptor('ficheiro', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    }),
  )
  upload(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() arquivo: Express.Multer.File | undefined,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.termos.salvarUpload(id, arquivo, u);
  }
  @Get(':id/assinado')
  async assinado(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() u: UsuarioAutenticado,
    @Res() res: Response,
  ) {
    const arquivo = await this.termos.baixarAssinado(id, u);
    const extensao = arquivo.tipo.split('/')[1].replace('jpeg', 'jpg');
    res
      .set({
        'Content-Type': arquivo.tipo,
        // Arquivo enviado por usuário: baixa em vez de abrir na nossa origem.
        'Content-Disposition': `attachment; filename="termo-${id}-assinado.${extensao}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      .end(arquivo.buffer);
  }
}
