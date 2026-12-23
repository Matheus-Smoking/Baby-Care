export type Tone = 'accent' | 'sleep' | 'feeding' | 'diaper' | 'health' | 'growth';

/** Classes completas: o Tailwind só gera o que encontra escrito no código. */
export const toneText: Record<Tone, string> = {
  accent: 'text-accent',
  sleep: 'text-sleep',
  feeding: 'text-feeding',
  diaper: 'text-diaper',
  health: 'text-health',
  growth: 'text-growth',
};

export const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ');
