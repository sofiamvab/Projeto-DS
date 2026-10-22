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
import { FileInterceptor } from '@nestjs/platform-express';
import { TermosService } from './termos.service';
import type { Response } from 'express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import type { Emprestimo } from '../../generated/prisma/client';

@Controller('termos')
export class TermosController {
  constructor(private readonly termosService: TermosService) {}

  @Get(':id/pdf')
  async baixarPdf(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ): Promise<void> {
    const buffer = await this.termosService.gerarPdf(id);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=termo-responsabilidade-${id}.pdf`,
      'Content-Length': buffer.length,
    });

    res.end(buffer);
  }

  @Post(':id/upload')
  @UseInterceptors(
    FileInterceptor('ficheiro', {
      storage: diskStorage({
        destination: './uploads/termos',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(
            null,
            `termo-${String(req.params.id)}-${uniqueSuffix}${extname(file.originalname)}`,
          );
        },
      }),
    }),
  )
  async uploadTermo(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() ficheiro: Express.Multer.File,
  ): Promise<Emprestimo> {
    return this.termosService.salvarUpload(id, ficheiro.path);
  }
}
