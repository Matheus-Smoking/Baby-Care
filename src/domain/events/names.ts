/** "7,45" ou "7.45". `null` se não for um número. */
export function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
}

/** Compara nomes digitados de formas diferentes: maiúsculas, acentos, espaços e plural simples. */
export const sameNameKey = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((word) =>
      word.length > 3 && /[oa]es$/.test(word)
        ? word.replace(/[oa]es$/, 'ao')
        : word.length > 3 && /[aeiou]s$/.test(word)
          ? word.slice(0, -1)
          : word,
    )
    .join(' ');
