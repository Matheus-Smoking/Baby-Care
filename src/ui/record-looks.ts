import {
  Droplets,
  Heart,
  Milk,
  Moon,
  Pill,
  Ruler,
  Thermometer,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import type { Tone } from './tone';

/** Ícone e cor de cada tipo de registro, iguais em todas as telas. */
export const recordLooks = {
  sleep: { Icon: Moon, tone: 'sleep' },
  nursing: { Icon: Heart, tone: 'feeding' },
  bottle: { Icon: Milk, tone: 'feeding' },
  solids: { Icon: Utensils, tone: 'feeding' },
  diaper: { Icon: Droplets, tone: 'diaper' },
  measurement: { Icon: Ruler, tone: 'growth' },
  temperature: { Icon: Thermometer, tone: 'health' },
  medicine: { Icon: Pill, tone: 'health' },
} as const satisfies Record<string, { Icon: LucideIcon; tone: Tone }>;
