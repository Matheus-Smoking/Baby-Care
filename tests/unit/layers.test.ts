// @vitest-environment node
import { ESLint } from 'eslint';
import { beforeAll, expect, test } from 'vitest';

const eslint = new ESLint();
const violations = async (filePath: string, code: string) => {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .map((m) => m.ruleId)
    .filter((id) => id?.startsWith('no-restricted'));
};

// O primeiro uso carrega o TypeScript e os plugins.
beforeAll(() => violations('src/domain/a.ts', ''), 60_000);

test.each([
  ['src/domain/sleep/a.ts', `import 'react';`],
  ['src/domain/sleep/a.ts', `import 'firebase/firestore';`],
  ['src/domain/sleep/a.ts', `import '@/data/x';`],
  ['src/domain/sleep/a.ts', `export const n = Date.now();`],
  ['src/domain/sleep/a.ts', `export const n = new Date();`],
  ['src/domain/sleep/a.ts', `export const n = window.name;`],
  ['src/data/a.ts', `import 'react';`],
  ['src/data/a.ts', `import '@/ui/button';`],
  ['src/ui/a.tsx', `import '@/domain/x';`],
  ['src/features/sleep/a.tsx', `import '@/features/feeding/x';`],
  ['src/features/sleep/a.tsx', `import 'firebase/auth';`],
  ['src/features/sleep/parts/a.tsx', `import '../../feeding/x';`],
  ['src/app/a.tsx', `import 'firebase/app';`],
])('%s recusa %s', async (file, code) => {
  expect(await violations(file, code)).toHaveLength(1);
});

test.each([
  ['src/data/a.ts', `import 'firebase/firestore'; import '@/domain/x';`],
  ['src/features/sleep/a.tsx', `import '@/domain/x'; import '@/data/x'; import '@/ui/button';`],
  ['src/app/a.tsx', `import '@/features/sleep/x';`],
  ['src/domain/sleep/a.ts', `export const at = (now: number) => new Date(now);`],
])('%s aceita %s', async (file, code) => {
  expect(await violations(file, code)).toEqual([]);
});
