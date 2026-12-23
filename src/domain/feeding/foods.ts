import type { Acceptance, BabyEvent, Symptom } from '../events/event';
import { sameNameKey } from '../events/names';

export const SOLIDS_SOURCES = {
  start: {
    name: 'Guia Alimentar para Crianças Brasileiras Menores de 2 Anos, Ministério da Saúde',
    url: 'https://portaldeboaspraticas.iff.fiocruz.br/wp-content/uploads/2019/11/guia_da_crianca_2019.pdf',
  },
  severe: { name: 'NHS', url: 'https://www.nhs.uk/conditions/anaphylaxis/' },
  emergency: {
    name: 'SAMU 192',
    url: 'https://www.gov.br/saude/pt-br/composicao/saes/samu-192',
  },
  allergens: {
    name: 'CDC',
    url: 'https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/when-what-and-how-to-introduce-solid-foods.html',
  },
};

/** Sinais que a fonte lista como emergência. */
const SEVERE: readonly Symptom[] = ['swelling', 'breathing', 'cough', 'drowsy'];
export const isSevere = (symptoms: readonly Symptom[]) => symptoms.some((s) => SEVERE.includes(s));

export interface FoodHistory {
  key: string;
  /** Como foi escrito da última vez. */
  name: string;
  /** Refeições em que apareceu. */
  times: number;
  firstAt: number;
  lastAt: number;
  acceptance: Acceptance | null;
  /** Refeições com sintoma. O sintoma pode ter vindo de outro alimento da mesma refeição. */
  withSymptoms: number;
}

/** Conta pelos registros: editar ou excluir uma refeição corrige tudo. */
export function foodHistory(meals: readonly BabyEvent<'solids'>[]): FoodHistory[] {
  const found = new Map<string, FoodHistory>();
  for (const { startAt, data } of [...meals].sort((a, b) => a.startAt - b.startAt)) {
    const inThisMeal = new Set<string>();
    for (const { name, acceptance } of data.foods) {
      const key = sameNameKey(name) || name;
      const previous = found.get(key);
      const repeated = inThisMeal.has(key);
      inThisMeal.add(key);
      found.set(key, {
        key,
        name,
        times: (previous?.times ?? 0) + (repeated ? 0 : 1),
        firstAt: previous?.firstAt ?? startAt,
        lastAt: startAt,
        acceptance: acceptance ?? previous?.acceptance ?? null,
        withSymptoms:
          (previous?.withSymptoms ?? 0) + (!repeated && data.symptoms.length > 0 ? 1 : 0),
      });
    }
  }
  return [...found.values()].sort((a, b) => b.lastAt - a.lastAt);
}

/** Grupos citados pelo CDC e pelo NHS. As palavras são nossas, só para agrupar o que foi digitado. */
const ALLERGENS = [
  { name: 'Ovo', words: ['ovo', 'omelete', 'gema', 'clara'] },
  {
    name: 'Leite de vaca',
    words: ['leite', 'iogurte', 'queijo', 'ricota', 'requeijao', 'manteiga'],
  },
  { name: 'Amendoim', words: ['amendoim'] },
  {
    name: 'Castanhas',
    words: ['castanha', 'noz', 'nozes', 'amendoa', 'avela', 'pistache', 'macadamia'],
  },
  { name: 'Trigo', words: ['trigo', 'pao', 'macarrao', 'massa', 'biscoito', 'bolo', 'cuscuz'] },
  {
    name: 'Peixe',
    words: ['peixe', 'tilapia', 'salmao', 'sardinha', 'atum', 'merluza', 'pescada', 'bacalhau'],
  },
  {
    name: 'Crustáceos e moluscos',
    words: ['camarao', 'caranguejo', 'siri', 'lagosta', 'mexilhao', 'ostra', 'lula', 'polvo'],
  },
  { name: 'Gergelim', words: ['gergelim', 'tahine'] },
];
/** "Leite de coco" e "leite materno" não são leite de vaca. */
const NOT_COW_MILK = /\b(materno|coco|aveia|arroz|soja|amendoa|castanha|vegetal)\b/;

export interface AllergenHistory {
  name: string;
  foods: FoodHistory[];
  times: number;
  withSymptoms: number;
}

export const allergenReport = (meals: readonly BabyEvent<'solids'>[]): AllergenHistory[] => {
  const all = foodHistory(meals);
  return ALLERGENS.map(({ name, words }) => {
    const foods = all.filter(
      ({ key }) =>
        key.split(' ').some((word) => words.includes(word)) &&
        !(name === 'Leite de vaca' && NOT_COW_MILK.test(key)),
    );
    const keys = new Set(foods.map(({ key }) => key));
    const containing = meals.filter(({ data }) =>
      data.foods.some((food) => keys.has(sameNameKey(food.name) || food.name)),
    );
    return {
      name,
      foods,
      times: containing.length,
      withSymptoms: containing.filter(({ data }) => data.symptoms.length > 0).length,
    };
  });
};
