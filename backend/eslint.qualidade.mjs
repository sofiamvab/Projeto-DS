// @ts-check
// Configuração de ESLint só para a análise de qualidade da Sprint 3 (Parte 2).
// Não substitui o lint oficial (eslint.config.mjs) nem roda na CI.
// Uso: npx eslint -c eslint.qualidade.mjs <arquivos>
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['src/generated/**', 'test/**', 'dist/**'],
  },
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      sourceType: 'module',
    },
    rules: {
      // Complexidade ciclomática por função (padrão do ESLint é 20; usamos 10).
      complexity: ['warn', { max: 10 }],
      // Long Method.
      'max-lines-per-function': [
        'warn',
        { max: 50, skipBlankLines: true, skipComments: true },
      ],
      // Long Parameter List.
      'max-params': ['warn', { max: 4 }],
      // Magic Numbers (índices e incrementos comuns liberados).
      'no-magic-numbers': [
        'warn',
        { ignore: [-1, 0, 1, 2], ignoreDefaultValues: true, enforceConst: true },
      ],
      // Aninhamento profundo.
      'max-depth': ['warn', { max: 3 }],
    },
  },
);
