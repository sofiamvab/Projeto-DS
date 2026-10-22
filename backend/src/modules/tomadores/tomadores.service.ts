import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
<<<<<<< HEAD
=======
import { Tomador } from '../../generated/prisma/client';
>>>>>>> 6929812196c95e04e47937716a87f0c46f8e8660
import { PrismaService } from '../../prisma/prisma.service';
import { CriarTomadorDto } from './dto/criar-tomador.dto';
import { AtualizarTomadorDto } from './dto/atualizar-tomador.dto';

@Injectable()
export class TomadoresService {
  constructor(private prisma: PrismaService) {}

  private mascararDado(
    dado: string | null,
    tipo: 'cpf' | 'telefone',
  ): string | null {
    if (!dado) return null;
    if (tipo === 'cpf' && dado.length >= 11) {
      return `***.${dado.substring(3, 6)}.${dado.substring(6, 9)}-**`;
    }
    if (tipo === 'telefone' && dado.length >= 8) {
      return `(**) *****-${dado.slice(-4)}`;
    }
    return dado;
  }

  private aplicarMascara(tomador: Tomador) {
    return {
      ...tomador,
      cpf: this.mascararDado(tomador.cpf, 'cpf'),
      telefone: this.mascararDado(tomador.telefone, 'telefone'),
    };
  }

  async criar(dto: CriarTomadorDto) {
    if (dto.cpf) {
      const existeCpf = await this.prisma.tomador.findUnique({
        where: { cpf: dto.cpf },
      });
      if (existeCpf) throw new ConflictException('CPF já cadastrado.');
    }
    if (dto.siape) {
      const existeSiape = await this.prisma.tomador.findUnique({
        where: { siape: dto.siape },
      });
      if (existeSiape) throw new ConflictException('SIAPE já cadastrado.');
    }
    const tomador = await this.prisma.tomador.create({ data: dto });
    return this.aplicarMascara(tomador);
  }

  async listar() {
    const tomadores = await this.prisma.tomador.findMany();
    return tomadores.map((t) => this.aplicarMascara(t));
  }

  async buscarPorId(id: number) {
    const tomador = await this.prisma.tomador.findUnique({ where: { id } });
    if (!tomador) throw new NotFoundException('Tomador não encontrado.');
    return this.aplicarMascara(tomador);
  }

  async atualizar(id: number, dto: AtualizarTomadorDto) {
    const tomadorExistente = await this.prisma.tomador.findUnique({
      where: { id },
    });
    if (!tomadorExistente)
      throw new NotFoundException('Tomador não encontrado.');

    if (dto.cpf && dto.cpf !== tomadorExistente.cpf) {
      const existeCpf = await this.prisma.tomador.findUnique({
        where: { cpf: dto.cpf },
      });
      if (existeCpf) throw new ConflictException('CPF já cadastrado.');
    }
    if (dto.siape && dto.siape !== tomadorExistente.siape) {
      const existeSiape = await this.prisma.tomador.findUnique({
        where: { siape: dto.siape },
      });
      if (existeSiape) throw new ConflictException('SIAPE já cadastrado.');
    }

    const tomador = await this.prisma.tomador.update({
      where: { id },
      data: dto,
    });
    return this.aplicarMascara(tomador);
  }

  async remover(id: number) {
    const tomador = await this.prisma.tomador.findUnique({ where: { id } });
    if (!tomador) throw new NotFoundException('Tomador não encontrado.');
    await this.prisma.tomador.delete({ where: { id } });
    return { message: 'Tomador removido com sucesso.' };
  }
}
