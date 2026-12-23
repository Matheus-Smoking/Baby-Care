import { useState } from 'react';
import { Link } from 'react-router';
import {
  answerPlan,
  BASICS,
  CONCERNS,
  goalLabels,
  goalSchema,
  PLAN_MIN_MONTHS,
  reviewDue,
  stepsOf,
  type ConcernId,
  type Goal,
  type PlanStep,
  type SleepPlan,
} from '@/domain/guides/sleep-plan';
import type { CivilDate } from '@/domain/time/civil-date';
import { fullDate } from '@/domain/time/period';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Checkbox } from '@/ui/checkbox';
import { cx } from '@/ui/tone';
import { GuideSources } from './sources';

interface SleepPlanScreenProps {
  plan: SleepPlan | null;
  /** Idade corrigida quando se aplica; senão, a idade. */
  months: number;
  today: CivilDate;
  editable: boolean;
  onSave: (plan: SleepPlan | null) => void;
}

export function SleepPlanScreen(props: SleepPlanScreenProps) {
  const { plan, editable } = props;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Plano de sono</h1>
      <p className="text-muted">
        Passos pequenos, um de cada vez. Cada bebê responde de um jeito, e nenhum resultado é
        garantido.
      </p>
      {plan ? (
        <Current {...props} plan={plan} />
      ) : editable ? (
        <Questions {...props} />
      ) : (
        <p>A família não começou um plano.</p>
      )}
    </div>
  );
}

function Questions({ months, today, onSave }: SleepPlanScreenProps) {
  const [concerns, setConcerns] = useState<readonly ConcernId[]>([]);
  const [goal, setGoal] = useState<Goal | null>(null);
  const answer = goal && answerPlan(months, concerns, goal);
  return (
    <>
      <Card>
        <fieldset>
          <legend className="font-semibold">Alguma destas coisas acontece agora?</legend>
          <p className="text-sm text-muted">Suas respostas não são guardadas.</p>
          <div className="mt-2">
            {CONCERNS.map(({ id, label }) => (
              <Checkbox
                key={id}
                checked={concerns.includes(id)}
                onChange={(on) =>
                  setConcerns(on ? [...concerns, id] : concerns.filter((other) => other !== id))
                }
              >
                {label}
              </Checkbox>
            ))}
          </div>
        </fieldset>
      </Card>
      <fieldset>
        <legend className="mb-1.5 font-semibold">O que vocês querem melhorar?</legend>
        <div className="flex flex-col gap-2">
          {goalSchema.options.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={goal === option}
              onClick={() => setGoal(option)}
              className={cx(
                'min-h-12 rounded-2xl px-4 text-left font-semibold',
                goal === option ? 'bg-accent text-on-accent' : 'bg-sunken text-text',
              )}
            >
              {goalLabels[option]}
            </button>
          ))}
        </div>
      </fieldset>
      {answer?.kind === 'urgent' && (
        <p role="alert" className="rounded-card bg-sunken p-5">
          <strong>Dificuldade para respirar é uma emergência: ligue 192 agora.</strong> Este plano
          não serve para isso.
        </p>
      )}
      {answer?.kind === 'doctor' && (
        <p role="alert" className="rounded-card bg-sunken p-5">
          <strong>Converse antes com o pediatra.</strong> O plano fica parado até vocês cuidarem
          disso.
        </p>
      )}
      {answer?.kind === 'too-young' && (
        <>
          <p>
            Antes dos {PLAN_MIN_MONTHS} meses, acordar várias vezes é esperado e não há mudança a
            fazer. Por enquanto, vale o básico:
          </p>
          <Steps steps={BASICS} />
        </>
      )}
      {answer?.kind === 'too-old' && (
        <p>
          As fontes usadas aqui são sobre bebês de até 2 anos. Para crianças maiores, converse com o
          pediatra.
        </p>
      )}
      {answer?.kind === 'plan' && goal && (
        <>
          <Steps steps={answer.steps} />
          <Button onClick={() => onSave({ goal, startedOn: today, done: [] })}>
            Começar o plano
          </Button>
        </>
      )}
    </>
  );
}

function Current({ plan, today, editable, onSave }: SleepPlanScreenProps & { plan: SleepPlan }) {
  const steps = stepsOf(plan.goal);
  return (
    <>
      <div>
        <h2 className="text-xl font-semibold">{goalLabels[plan.goal]}</h2>
        <p className="text-muted">Começou em {fullDate(plan.startedOn)}.</p>
      </div>
      {reviewDue(plan, today) && (
        <Card>
          <section aria-label="Revisão" className="flex flex-col gap-2">
            <h2 className="font-semibold">Hora de rever</h2>
            <p>Já faz uma semana. Compare os registros e decidam se continuam, mudam ou param.</p>
            <Link
              to="/relatorios"
              className="flex min-h-12 items-center text-accent underline underline-offset-4"
            >
              Comparar as semanas
            </Link>
            {editable && (
              <Button variant="secondary" onClick={() => onSave({ ...plan, startedOn: today })}>
                Continuar por mais uma semana
              </Button>
            )}
          </section>
        </Card>
      )}
      <Steps
        steps={steps}
        done={plan.done}
        onDone={
          editable
            ? (id, on) =>
                onSave({
                  ...plan,
                  done: on ? [...plan.done, id] : plan.done.filter((other) => other !== id),
                })
            : undefined
        }
      />
      <p className="rounded-2xl bg-sunken px-4 py-3">
        Pare e fale com o pediatra se houver febre, dificuldade para mamar, pouco ganho de peso ou
        qualquer coisa que preocupe. Com dificuldade para respirar, ligue 192.
      </p>
      {editable && (
        <Button variant="ghost" onClick={() => onSave(null)}>
          Encerrar o plano
        </Button>
      )}
    </>
  );
}

interface StepsProps {
  steps: readonly PlanStep[];
  done?: readonly string[];
  onDone?: ((id: string, done: boolean) => void) | undefined;
}

function Steps({ steps, done = [], onDone }: StepsProps) {
  return (
    <ol className="flex flex-col gap-3">
      {steps.map(({ id, text, reason, source }) => (
        <li key={id}>
          <Card>
            {onDone ? (
              <Checkbox checked={done.includes(id)} onChange={(on) => onDone(id, on)}>
                <span className="font-semibold">{text}</span>
              </Checkbox>
            ) : (
              <p className="font-semibold">
                {text}
                {done.includes(id) && ' (feito)'}
              </p>
            )}
            <p className="mt-2 text-muted">Por quê: {reason}</p>
            <GuideSources ids={[source]} />
          </Card>
        </li>
      ))}
    </ol>
  );
}
