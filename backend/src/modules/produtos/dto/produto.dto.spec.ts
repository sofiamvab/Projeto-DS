import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CriarCategoriaDto } from '../../categorias/dto/criar-categoria.dto';
import { AtualizarProdutoDto } from './atualizar-produto.dto';
import { CriarProdutoDto } from './criar-produto.dto';
import { ListarProdutosDto } from './listar-produtos.dto';

describe('DTOs do catálogo', () => {
  const produtoValido = {
    descricao: 'Papel A4',
    unidade: 'resma',
    categoriaId: 1,
    tipoControle: 'CONSUMO',
  };

  it.each(['', '   ', null, 123])(
    'recusa nome de categoria inválido: %s',
    async (nome) => {
      const dto = plainToInstance(CriarCategoriaDto, { nome });
      expect(await validate(dto)).not.toHaveLength(0);
    },
  );

  it('normaliza espaços nos campos usados para identificar o cadastro', async () => {
    const dto = plainToInstance(CriarProdutoDto, {
      ...produtoValido,
      descricao: ' Papel A4 ',
      unidade: ' resma ',
      codigo: ' A001 ',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto).toMatchObject({
      descricao: 'Papel A4',
      unidade: 'resma',
      codigo: 'A001',
    });
  });

  it.each([
    { descricao: ' ' },
    { unidade: null },
    { categoriaId: '1' },
    { categoriaId: 1.5 },
    { categoriaId: 0 },
    { categoriaId: 2147483648 },
    { tipoControle: 'OUTRO' },
    { codigo: ' ' },
  ])('recusa produto inválido: %j', async (campos) => {
    const dto = plainToInstance(CriarProdutoDto, {
      ...produtoValido,
      ...campos,
    });
    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('permite limpar somente os campos opcionais na edição', async () => {
    const dto = plainToInstance(AtualizarProdutoDto, {
      codigo: null,
      marca: null,
      modelo: null,
    });
    expect(await validate(dto)).toHaveLength(0);
    for (const campo of [
      'descricao',
      'unidade',
      'categoriaId',
      'tipoControle',
      'ativo',
    ]) {
      expect(
        await validate(plainToInstance(AtualizarProdutoDto, { [campo]: null })),
      ).not.toHaveLength(0);
    }
  });

  it('interpreta ativo=false como booleano falso, sem conversão por truthiness', async () => {
    const dto = plainToInstance(ListarProdutosDto, {
      ativo: 'false',
      categoriaId: '2',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.ativo).toBe(false);
    expect(dto.categoriaId).toBe(2);
  });

  it.each(['0', '1', 'sim', '', ['true', 'false']])(
    'recusa booleano de filtro inválido: %j',
    async (ativo) => {
      expect(
        await validate(plainToInstance(ListarProdutosDto, { ativo })),
      ).not.toHaveLength(0);
    },
  );
});
