export const SOURCES = {
  sbp: {
    name: 'Sociedade Brasileira de Pediatria',
    url: 'https://www.sbp.com.br/bebe-deve-dormir-de-barriga-para-cima-ou-de-lado-pediatras-reforcam-recomendacoes-para-o-sono-seguro/',
  },
  cdc: {
    name: 'CDC, sono seguro',
    url: 'https://www.cdc.gov/sudden-infant-death/sleep-safely/index.html',
  },
  aap: {
    name: 'Academia Americana de Pediatria',
    url: 'https://www.healthychildren.org/English/ages-stages/baby/sleep/Pages/Getting-Your-Baby-to-Sleep.aspx',
  },
  nhs: {
    name: 'NHS, ajudar o bebê a dormir',
    url: 'https://www.nhs.uk/baby/caring-for-a-newborn/helping-your-baby-to-sleep/',
  },
  cleveland: {
    name: 'Cleveland Clinic',
    url: 'https://health.clevelandclinic.org/wake-windows-by-age',
  },
  boysTown: {
    name: 'Boys Town National Research Hospital',
    url: 'https://www.boystownhospital.org/knowledge-center/transitioning-two-naps-to-one',
  },
  nationwide: {
    name: "Nationwide Children's Hospital",
    url: 'https://www.nationwidechildrens.org/babys-sleep-noise-machine-loud/',
  },
  henryFord: {
    name: 'Henry Ford Health',
    url: 'https://www.henryford.com/blog/2026/06/are-white-noise-machines-safe-for-your-baby',
  },
} as const;
export type SourceId = keyof typeof SOURCES;

export interface Guide {
  id: string;
  title: string;
  points: readonly string[];
  sources: readonly SourceId[];
}
/** Data em que os textos foram conferidos com as fontes. */
export const GUIDES_REVIEWED = '2026-12-23';

/** Resumos nossos. Cada ponto está em ao menos uma das fontes listadas. */
export const GUIDES: readonly Guide[] = [
  {
    id: 'sono-seguro',
    title: 'Sono seguro',
    points: [
      'Até 1 ano, coloque o bebê para dormir de barriga para cima, de dia e de noite.',
      'Use uma superfície firme, plana e sem inclinação, com lençol bem preso.',
      'Deixe fora do berço travesseiros, cobertas soltas, protetores, naninhas e bichos de pelúcia.',
      'O berço no quarto dos adultos é o recomendado, de preferência até pelo menos os 6 meses.',
      'Não cubra a cabeça e evite roupa demais. Suor ou peito quente indicam calor.',
    ],
    sources: ['sbp', 'cdc'],
  },
  {
    id: 'sinais-de-sono',
    title: 'Sinais de sono',
    points: [
      'Bocejar, esfregar os olhos, piscar mais e ficar com o olhar parado são sinais comuns.',
      'O bebê também costuma ficar menos ativo.',
      'Cada bebê tem os seus sinais. Anote a que horas aparecem para reconhecer o padrão.',
      'O tempo acordado varia de um dia para o outro, e isso é normal.',
    ],
    sources: ['cleveland'],
  },
  {
    id: 'despertares',
    title: 'Despertares à noite',
    points: [
      'Recém-nascidos acordam várias vezes à noite, também porque precisam mamar.',
      'Aos 6 meses ainda é normal acordar e voltar a dormir depois de alguns minutos.',
      'Dentes, fome, doença, calor ou frio podem atrapalhar o sono.',
      'À noite, fale baixo e estimule pouco ao alimentar ou trocar.',
      'Se o sono preocupa você, converse com o pediatra.',
    ],
    sources: ['nhs', 'aap'],
  },
  {
    id: 'transicao-de-sonecas',
    title: 'De duas sonecas para uma',
    points: [
      'A passagem de duas sonecas para uma costuma acontecer entre 15 e 18 meses.',
      'Nessa fase, pode ser preciso antecipar a hora de dormir à noite para compensar.',
    ],
    sources: ['boysTown'],
  },
  {
    id: 'ruido',
    title: 'Ruído para dormir',
    points: [
      'Deixe o aparelho o mais longe possível do bebê: a pelo menos 2 metros do berço.',
      'Nunca use o volume máximo. Se precisar levantar a voz para ser ouvido, está alto demais.',
      'A referência citada é ficar abaixo de 50 a 60 decibéis.',
      'Desligue quando o bebê acordar: ele precisa ouvir a fala com clareza.',
    ],
    sources: ['nationwide', 'henryFord'],
  },
];
