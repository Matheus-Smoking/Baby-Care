import { z } from 'zod';
import { ageOn, correctedAgeOn } from '../family/age';
import type { Child } from '../family/child';
import { daysBetween, isCivilDate, type CivilDate } from '../time/civil-date';

export const MILESTONES_SOURCE = {
  name: 'Caderneta da Criança, 7ª edição revisada, Ministério da Saúde, 2025',
  url: 'https://bvsms.saude.gov.br/bvs/publicacoes/caderneta_crianca_menina_passaporte_cidadania_7edrev.pdf',
  pages: 'páginas 81 a 83',
  license: 'CC BY-NC-SA 4.0',
};

export interface MilestoneGroup {
  /** Faixa em meses, como na Caderneta. */
  from: number;
  to: number;
  items: readonly { id: string; title: string }[];
}

/** Marcos da Caderneta, em palavras nossas. A ordem e as faixas são as do documento. */
export const MILESTONE_GROUPS: readonly MilestoneGroup[] = [
  {
    from: 0,
    to: 1,
    items: [
      { id: 'postura-flexionada', title: 'Deitado, fica com braços e pernas dobrados' },
      { id: 'observa-rosto', title: 'Olha para um rosto próximo' },
      { id: 'reage-som', title: 'Reage a um som' },
      { id: 'eleva-cabeca', title: 'De bruços, levanta a cabeça' },
    ],
  },
  {
    from: 1,
    to: 2,
    items: [
      { id: 'sorri', title: 'Sorri quando alguém conversa com ele' },
      { id: 'abre-maos', title: 'Abre as mãos sozinho' },
      { id: 'emite-sons', title: 'Faz sons que não são choro' },
      { id: 'movimenta-membros', title: 'Mexe bem os braços e as pernas' },
    ],
  },
  {
    from: 2,
    to: 4,
    items: [
      { id: 'contato-social', title: 'Responde à conversa com sorrisos e sons' },
      { id: 'segura-objetos', title: 'Segura um objeto por alguns segundos' },
      { id: 'ri-alto', title: 'Dá gargalhadas' },
      { id: 'apoia-antebracos', title: 'De bruços, se apoia nos antebraços' },
    ],
  },
  {
    from: 4,
    to: 6,
    items: [
      { id: 'busca-objetos', title: 'Tenta alcançar um objeto' },
      { id: 'leva-boca', title: 'Leva objetos à boca' },
      { id: 'localiza-som', title: 'Vira a cabeça na direção de um som' },
      { id: 'rola', title: 'Rola' },
    ],
  },
  {
    from: 6,
    to: 9,
    items: [
      { id: 'esconde-achou', title: 'Brinca de esconde-achou' },
      { id: 'troca-maos', title: 'Passa um objeto de uma mão para a outra' },
      { id: 'duplica-silabas', title: 'Repete sílabas, como "dadá"' },
      { id: 'senta', title: 'Senta sem apoio' },
    ],
  },
  {
    from: 9,
    to: 12,
    items: [
      { id: 'imita-gestos', title: 'Imita gestos, como dar tchau' },
      { id: 'pinca', title: 'Pega coisas pequenas com o polegar e o indicador' },
      { id: 'jargao', title: 'Conversa em uma língua só dele' },
      { id: 'anda-apoio', title: 'Anda com apoio' },
    ],
  },
  {
    from: 12,
    to: 15,
    items: [
      { id: 'mostra-quer', title: 'Mostra o que quer sem precisar chorar' },
      { id: 'blocos-caneca', title: 'Põe um bloco dentro da caneca' },
      { id: 'uma-palavra', title: 'Diz uma palavra' },
      { id: 'anda', title: 'Anda sozinho' },
    ],
  },
  {
    from: 15,
    to: 18,
    items: [
      { id: 'usa-colher', title: 'Come com colher ou garfo, derramando pouco' },
      { id: 'torre-2', title: 'Empilha 2 cubos' },
      { id: 'tres-palavras', title: 'Diz 3 palavras' },
      { id: 'anda-tras', title: 'Anda para trás' },
    ],
  },
  {
    from: 18,
    to: 24,
    items: [
      { id: 'tira-roupa', title: 'Tira uma peça de roupa' },
      { id: 'torre-3', title: 'Empilha 3 cubos' },
      { id: 'aponta-figuras', title: 'Aponta 2 figuras' },
      { id: 'chuta-bola', title: 'Chuta uma bola' },
    ],
  },
  {
    from: 24,
    to: 30,
    items: [
      { id: 'veste-ajuda', title: 'Veste uma peça de roupa com alguém por perto' },
      { id: 'torre-6', title: 'Empilha 6 cubos' },
      { id: 'frase-2', title: 'Junta 2 palavras em uma frase' },
      { id: 'pula', title: 'Pula com os dois pés' },
    ],
  },
  {
    from: 30,
    to: 36,
    items: [
      { id: 'brinca-criancas', title: 'Brinca com outras crianças' },
      { id: 'desenha-linha', title: 'Copia o desenho de uma linha' },
      { id: 'reconhece-acoes', title: 'Aponta a figura de quem faz uma ação' },
      { id: 'arremessa', title: 'Joga a bola por cima do ombro' },
    ],
  },
  {
    from: 36,
    to: 42,
    items: [
      { id: 'veste-camiseta', title: 'Veste a camiseta sem ajuda' },
      { id: 'polegar', title: 'Faz o sinal de positivo com o polegar' },
      { id: 'frio-fome', title: 'Sabe o que fazer quando está com frio ou fome' },
      { id: 'um-pe', title: 'Fica em um pé só por 1 segundo' },
    ],
  },
];

const titles = new Map(MILESTONE_GROUPS.flatMap(({ items }) => items.map((i) => [i.id, i.title])));
export const isReference = (id: string) => titles.has(id);

export const MILESTONE_TITLE_MAX = 60;
/** Identificador de um marco da Caderneta ou gerado pelo Firestore. */
export const milestoneIdSchema = z.string().regex(/^[A-Za-z0-9-]{1,40}$/);

export const milestoneSchema = z.object({
  /** Só nos marcos criados pela família. */
  title: z.string().trim().min(1).max(MILESTONE_TITLE_MAX).nullable(),
  achievedOn: z.string().refine(isCivilDate),
  note: z.string().min(1).max(500).nullable(),
  photo: z.boolean(),
});
export type MilestoneRecord = z.infer<typeof milestoneSchema>;
export type Milestone = MilestoneRecord & { id: string };

export const milestoneTitle = ({ id, title }: Pick<Milestone, 'id' | 'title'>) =>
  title ?? titles.get(id) ?? 'Marco';

/** Grupo da idade da criança, corrigida em prematuros. `null` fora da lista. */
export function currentGroup(
  child: Pick<Child, 'birthDate' | 'dueDate'>,
  today: CivilDate,
): MilestoneGroup | null {
  if (daysBetween(child.birthDate, today) < 0) return null;
  const corrected = correctedAgeOn(child, today);
  const months =
    corrected.kind === 'corrected'
      ? corrected.age.months
      : corrected.kind === 'before-due-date'
        ? 0
        : ageOn(child.birthDate, today).months;
  return MILESTONE_GROUPS.find(({ from, to }) => months >= from && months < to) ?? null;
}

export function checkMilestone(
  draft: { title: string | null; achievedOn: string },
  birthDate: CivilDate,
  today: CivilDate,
): { title?: string; achievedOn?: string } {
  const errors: { title?: string; achievedOn?: string } = {};
  if (draft.title !== null && !draft.title.trim()) errors.title = 'Escreva qual foi a conquista.';
  if (!isCivilDate(draft.achievedOn)) errors.achievedOn = 'Informe a data.';
  else if (daysBetween(draft.achievedOn, today) < 0)
    errors.achievedOn = 'A data não pode ser no futuro.';
  else if (daysBetween(birthDate, draft.achievedOn) < 0)
    errors.achievedOn = 'A data é anterior ao nascimento.';
  return errors;
}
