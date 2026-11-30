import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

const maxLines = ['error', { max: 200, skipBlankLines: true, skipComments: true }];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.data/**',
      '**/playwright-report/**',
      '**/test-results/**',
      'design/preview.html',
      '.playwright-mcp/**',
    ],
  },
  {
    files: ['**/*.ts'],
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
