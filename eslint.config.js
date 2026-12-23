import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Limites de camada definidos em docs/architecture/architecture.md, seção 2. */
const FIREBASE = {
  group: ['firebase', 'firebase/*', '@firebase/*'],
  message: 'Somente src/data acessa o Firebase.',
};
const REACT = {
  group: ['react', 'react/*', 'react-dom', 'react-dom/*', 'react-router', 'lucide-react'],
  message: 'Esta camada não conhece React.',
};
const layer = (...names) => ({
  group: names.flatMap((n) => [`@/${n}`, `@/${n}/**`]),
  message: 'Import viola os limites de camada do projeto.',
});
// Fora da própria pasta, use sempre "@/": assim os limites acima enxergam o destino.
const DEEP_RELATIVE = { group: ['../../*'], message: 'Use o alias "@/" entre módulos.' };

const restrict = (files, ...patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [DEEP_RELATIVE, ...patterns] }] },
});

export default tseslint.config(
  { ignores: ['dist', 'dist-e2e', 'coverage', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  { languageOptions: { globals: { ...globals.browser } } },
  // `const { a, ...resto }` é o jeito de tirar um campo.
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }] } },
  { files: ['*.config.*', 'scripts/**', 'tests/**'], languageOptions: { globals: globals.node } },
  { files: ['src/**/*.{ts,tsx}'], ...hooks.configs.flat.recommended },
  restrict(['src/domain/**'], FIREBASE, REACT, layer('app', 'data', 'features', 'ui')),
  restrict(['src/data/**'], REACT, layer('app', 'features', 'ui')),
  restrict(['src/ui/**'], FIREBASE, layer('app', 'data', 'domain', 'features')),
  restrict(['src/features/**'], FIREBASE, layer('app', 'features')),
  restrict(['src/app/**'], FIREBASE),
  {
    files: ['src/domain/**'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'navigator'],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CallExpression[callee.object.name="Date"][callee.property.name="now"]',
          message: 'Receba "now" por parâmetro.',
        },
        {
          selector: 'NewExpression[callee.name="Date"][arguments.length=0]',
          message: 'Receba "now" por parâmetro.',
        },
      ],
    },
  },
);
