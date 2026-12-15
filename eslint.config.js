import eslint from '@eslint/js';
import i18next from 'eslint-plugin-i18next';
import tseslint from 'typescript-eslint';

const maxLines = ['error', { max: 200, skipBlankLines: true, skipComments: true }];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/dist-demo/**',
      '**/coverage/**',
      '**/.data/**',
      '**/playwright-report/**',
      '**/test-results/**',
      'design/preview.html',
      '.playwright-mcp/**',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [eslint.configs.recommended, tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: { 'max-lines': maxLines },
  },
  {
    // No text written in the code: every visible string comes from the translation files.
    files: ['apps/web/src/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    extends: [i18next.configs['flat/recommended']],
  },
  {
    files: ['eslint.config.js'],
    extends: [eslint.configs.recommended],
    rules: { 'max-lines': maxLines },
  },
  {
    // Approved browser scripts: only the size rule applies.
    files: ['design/mockups/**/*.js'],
    rules: { 'max-lines': maxLines },
  },
);
