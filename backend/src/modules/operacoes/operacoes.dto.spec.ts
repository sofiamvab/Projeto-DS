// Validação do setor proprietário do bem: o ValidationPipe aplica o transform
// antes das regras, então espaços nas pontas não podem virar um setor válido.
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AtualizarBemDto, CriarBemDto } from './operacoes.dto';

const base = { produtoId: 1, estoqueId: 1, tombamento: 'TB-1' };

async function erros(dto: object, classe: new () => object) {
  const instancia = plainToInstance(classe, dto);
  return (await validate(instancia)).map((e) => e.property);
}

describe('setorProprietario — espaços nas pontas', () => {
  it('aceita e recorta o setor ao criar', async () => {
    // Técnica: partição (válida: com espaços) — Requisito: ESCOPO 4 (setorProprietario)
    const dto = plainToInstance(CriarBemDto, {
      ...base,
      setorProprietario: '  Gerência de Sistemas  ',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.setorProprietario).toBe('Gerência de Sistemas');
  });

  it('recusa setor só com espaços ao editar', async () => {
    // Técnica: partição (inválida: vazio após recorte) — Requisito: ESCOPO 4
    expect(
      await erros({ setorProprietario: '   ' }, AtualizarBemDto),
    ).toContain('setorProprietario');
  });

  it('recusa setor só com espaços ao criar', async () => {
    // Técnica: partição (inválida: vazio após recorte) — Requisito: ESCOPO 4
    expect(
      await erros({ ...base, setorProprietario: '   ' }, CriarBemDto),
    ).toContain('setorProprietario');
  });
});
