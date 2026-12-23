import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-baby-care',
    firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8') },
  });
});
afterAll(() => env.cleanup());

const google = { email_verified: true, firebase: { sign_in_provider: 'google.com' as const } };
const as = (uid: string, token: object = {}) =>
  env
    .authenticatedContext(uid, { email: `${uid}@example.com`, ...google, ...token })
    .firestore() as unknown as Firestore;
const anonymous = () => env.unauthenticatedContext().firestore() as unknown as Firestore;

const now = serverTimestamp;
const family = (uid: string, extra = {}) => ({
  name: 'Família',
  ownerId: uid,
  members: { [uid]: 'owner' },
  names: { [uid]: 'Pessoa' },
  timeZone: 'America/Sao_Paulo',
  createdAt: now(),
  updatedAt: now(),
  schemaVersion: 1,
  ...extra,
});
const child = (uid: string, extra = {}) => ({
  name: 'Bebê',
  birthDate: '2026-01-31',
  dueDate: null,
  sexForCurves: null,
  createdBy: uid,
  createdAt: now(),
  updatedBy: uid,
  updatedAt: now(),
  schemaVersion: 1,
  ...extra,
});
const profile = (extra = {}) => ({
  familyIds: ['new'],
  activeFamilyId: 'new',
  activeChildId: 'c',
  privacyVersion: 1,
  privacyAcceptedAt: now(),
  createdAt: now(),
  updatedAt: now(),
  schemaVersion: 1,
  ...extra,
});
const avatar = (uid: string, extra = {}) => ({
  dataUrl: 'data:image/jpeg;base64,AAAA',
  updatedBy: uid,
  updatedAt: now(),
  ...extra,
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'access/ana@example.com'), { enabled: true });
    await setDoc(doc(db, 'access/desligada@example.com'), { enabled: false });
    await setDoc(doc(db, 'families/f'), {
      ...family('ana'),
      members: { ana: 'owner', caio: 'caregiver', vera: 'viewer' },
    });
    await setDoc(doc(db, 'families/f/children/c'), child('ana'));
    await setDoc(doc(db, 'families/f/children/c/media/avatar'), avatar('ana'));
    await setDoc(doc(db, 'users/ana'), profile({ familyIds: ['f'], activeFamilyId: 'f' }));
  });
});

const register = (
  db: Firestore,
  uid: string,
  overrides: { family?: object; user?: object } = {},
) => {
  const batch = writeBatch(db);
  batch.set(doc(db, 'families/new'), family(uid, overrides.family));
  batch.set(doc(db, 'families/new/children/c'), child(uid));
  batch.set(doc(db, `users/${uid}`), profile(overrides.user));
  return batch.commit();
};

describe('liberação e cadastro', () => {
  beforeEach(() => env.withSecurityRulesDisabled((c) => c.firestore().doc('users/ana').delete()));

  test('conta liberada cadastra família, criança e perfil juntos', () =>
    assertSucceeds(register(as('ana'), 'ana')));
  test('e-mail com maiúsculas é reconhecido', () =>
    assertSucceeds(register(as('ana', { email: 'Ana@Example.com' }), 'ana')));

  test.each([
    ['não liberada', 'intruso', {}],
    ['com liberação desligada', 'desligada', {}],
    ['com e-mail não verificado', 'ana', { email_verified: false }],
    ['por outro provedor', 'ana', { firebase: { sign_in_provider: 'password' } }],
  ])('conta %s não cadastra', (_, uid, token) => assertFails(register(as(uid, token), uid)));

  test.each([
    ['dono diferente', { ownerId: 'bia' }],
    ['membro extra', { members: { ana: 'owner', bia: 'owner' } }],
    ['campo extra', { admin: true }],
    ['data forjada', { createdAt: Timestamp.fromMillis(0) }],
  ])('família com %s é recusada', (_, extra) =>
    assertFails(register(as('ana'), 'ana', { family: extra })),
  );

  test('família, criança e perfil só nascem juntos', async () => {
    const db = as('ana');
    await assertFails(setDoc(doc(db, 'families/new'), family('ana')));
    await assertFails(setDoc(doc(db, 'users/ana'), profile()));
    const noChild = writeBatch(db);
    noChild.set(doc(db, 'families/new'), family('ana'));
    noChild.set(doc(db, 'users/ana'), profile());
    await assertFails(noChild.commit());
    const noProfile = writeBatch(db);
    noProfile.set(doc(db, 'families/new'), family('ana'));
    noProfile.set(doc(db, 'families/new/children/c'), child('ana'));
    await assertFails(noProfile.commit());
    await assertFails(register(db, 'ana', { user: { familyIds: ['new', 'f'] } }));
  });
  test('perfil não nasce apontando para família alheia', async () => {
    await env.withSecurityRulesDisabled((c) =>
      c.firestore().doc('access/bia@example.com').set({ enabled: true }),
    );
    await assertFails(
      setDoc(doc(as('bia'), 'users/bia'), profile({ familyIds: ['f'], activeFamilyId: 'f' })),
    );
  });
  test('quem já tem perfil não cria outra família', async () => {
    const db = as('ana');
    await assertSucceeds(register(db, 'ana'));
    const batch = writeBatch(db);
    batch.set(doc(db, 'families/outra'), family('ana'));
    batch.set(doc(db, 'families/outra/children/c'), child('ana'));
    batch.set(doc(db, 'users/ana'), profile({ familyIds: ['outra'], activeFamilyId: 'outra' }));
    await assertFails(batch.commit());
  });

  test('cada um lê só a própria liberação, sem listar nem escrever', async () => {
    await assertSucceeds(getDoc(doc(as('ana'), 'access/ana@example.com')));
    await assertSucceeds(getDoc(doc(as('novo'), 'access/novo@example.com')));
    await assertFails(getDoc(doc(as('novo'), 'access/ana@example.com')));
    await assertFails(getDocs(collection(as('ana'), 'access')));
    await assertFails(setDoc(doc(as('novo'), 'access/novo@example.com'), { enabled: true }));
    await assertFails(getDoc(doc(anonymous(), 'access/ana@example.com')));
  });
});

describe('isolamento entre famílias', () => {
  const paths = ['families/f', 'families/f/children/c', 'families/f/children/c/media/avatar'];

  test.each(paths)('membros leem %s', async (path) => {
    for (const uid of ['ana', 'caio', 'vera']) await assertSucceeds(getDoc(doc(as(uid), path)));
  });
  test.each(paths)('estranho e anônimo não leem %s', async (path) => {
    await assertFails(getDoc(doc(as('intruso'), path)));
    await assertFails(getDoc(doc(anonymous(), path)));
  });
  test('ninguém lista famílias; só membros listam crianças', async () => {
    await assertFails(getDocs(collection(as('ana'), 'families')));
    await assertSucceeds(getDocs(collection(as('vera'), 'families/f/children')));
    await assertFails(getDocs(collection(as('intruso'), 'families/f/children')));
  });
  test('estranho liberado não se coloca em família existente', async () => {
    await env.withSecurityRulesDisabled((c) =>
      c.firestore().doc('access/bia@example.com').set({ enabled: true }),
    );
    const db = as('bia');
    await assertFails(setDoc(doc(db, 'families/f'), family('bia')));
    await assertFails(updateDoc(doc(db, 'families/f'), { 'members.bia': 'owner' }));
    const batch = writeBatch(db);
    batch.update(doc(db, 'families/f'), { 'members.bia': 'owner' });
    batch.set(doc(db, 'families/f/children/x'), child('bia'));
    await assertFails(batch.commit());
  });
  test('perfil de outra pessoa é inacessível', async () => {
    await assertFails(getDoc(doc(as('caio'), 'users/ana')));
    await assertFails(
      updateDoc(doc(as('caio'), 'users/ana'), { activeChildId: 'x', updatedAt: now() }),
    );
  });
  test('apontar o perfil para outra família não dá acesso a ela', async () => {
    await env.withSecurityRulesDisabled((c) =>
      c
        .firestore()
        .doc('users/intruso')
        .set(profile() as Record<string, unknown>),
    );
    const db = as('intruso');
    await assertFails(
      updateDoc(doc(db, 'users/intruso'), { activeFamilyId: 'f', updatedAt: now() }),
    );
    await assertFails(getDoc(doc(db, 'families/f/children/c')));
  });
});

describe('papéis', () => {
  const rename = (uid: string, extra = {}) =>
    updateDoc(doc(as(uid), 'families/f/children/c'), {
      name: 'Novo',
      updatedBy: uid,
      updatedAt: now(),
      ...extra,
    });

  test('dono e cuidador editam; quem só acompanha, não', async () => {
    await assertSucceeds(rename('ana'));
    await assertSucceeds(rename('caio'));
    await assertFails(rename('vera'));
    await assertFails(rename('intruso'));
  });
  test('cuidador não muda papéis nem propriedade', async () => {
    const ref = doc(as('caio'), 'families/f');
    await assertFails(updateDoc(ref, { 'members.caio': 'owner' }));
    await assertFails(updateDoc(ref, { ownerId: 'caio' }));
    await assertFails(updateDoc(ref, { 'members.ana': deleteField() }));
  });
  test('ex-membro perde o acesso', async () => {
    await env.withSecurityRulesDisabled((c) =>
      c
        .firestore()
        .doc('families/f')
        .update({ members: { ana: 'owner' } }),
    );
    await assertFails(getDoc(doc(as('caio'), 'families/f/children/c')));
    await assertFails(rename('caio'));
  });
  test('criança e família não são excluídas sem a marca de exclusão', async () => {
    await assertFails(deleteDoc(doc(as('ana'), 'families/f/children/c')));
    await assertFails(deleteDoc(doc(as('ana'), 'families/f')));
  });
});

describe('validação da criança', () => {
  const create = (extra: object) =>
    setDoc(doc(as('ana'), 'families/f/children/n'), child('ana', extra));

  test.each([
    { dueDate: '2026-03-01', sexForCurves: 'female' },
    { sexForCurves: 'male' },
    { birthDate: new Date().toISOString().slice(0, 10) },
  ])('aceita %j', (extra) => assertSucceeds(create(extra)));

  test.each([
    { name: '' },
    { name: 'a'.repeat(41) },
    { name: 5 },
    { birthDate: '31/01/2026' },
    { birthDate: '2026-13-01' },
    { birthDate: '2999-01-01' },
    { dueDate: 'amanhã' },
    { sexForCurves: 'outro' },
    { createdBy: 'caio' },
    { updatedBy: 'caio' },
    { updatedAt: Timestamp.fromMillis(0) },
    { schemaVersion: 2 },
    { cpf: '000' },
  ])('recusa %j', (extra) => assertFails(create(extra)));

  const settings = { awake: null, adjust: 0, naps: null, night: null };
  const custom = {
    awake: { min: 90, max: 150 },
    adjust: -30,
    naps: 3,
    night: { start: 1140, end: 420 },
  };
  test.each([null, settings, custom])('aceita ajustes de sono %j', async (sleepSettings) => {
    await assertSucceeds(create({ sleepSettings }));
    await assertSucceeds(
      updateDoc(doc(as('caio'), 'families/f/children/c'), {
        sleepSettings,
        updatedBy: 'caio',
        updatedAt: now(),
      }),
    );
  });
  test.each([
    'texto',
    {},
    { ...settings, extra: 1 },
    { ...settings, adjust: 31 },
    { ...settings, naps: 7 },
    { ...settings, naps: 1.5 },
    { ...settings, awake: { min: 90, max: 90 } },
    { ...settings, awake: { min: 5, max: 90 } },
    { ...settings, awake: { min: 90, max: 721 } },
    { ...settings, awake: { min: 90, max: 100, nota: 'x' } },
    { ...settings, night: { start: 600, end: 420 } },
    { ...settings, night: { start: 1140 } },
  ])('recusa ajustes de sono %j', (sleepSettings) => assertFails(create({ sleepSettings })));
  test('quem só acompanha e quem é de fora não mudam os ajustes de sono', async () => {
    for (const uid of ['vera', 'estranho'])
      await assertFails(
        updateDoc(doc(as(uid), 'families/f/children/c'), {
          sleepSettings: settings,
          updatedBy: uid,
          updatedAt: now(),
        }),
      );
  });

  test('autoria original é imutável', async () => {
    const ref = doc(as('caio'), 'families/f/children/c');
    const base = { updatedBy: 'caio', updatedAt: now() };
    await assertFails(updateDoc(ref, { ...base, createdBy: 'caio' }));
    await assertFails(updateDoc(ref, { ...base, createdAt: now() }));
    await assertFails(updateDoc(ref, { name: 'X', updatedAt: now(), updatedBy: 'ana' }));
  });
});

describe('atalhos e atividades', () => {
  const change = (uid: string, settings: object) =>
    updateDoc(doc(as(uid), 'families/f/children/c'), {
      ...settings,
      updatedBy: uid,
      updatedAt: now(),
    });
  const save = (uid: string, careSettings: unknown) => change(uid, { careSettings });
  const ten = Array.from({ length: 10 }, (_, i) => `${i}`.repeat(40));
  test('quem edita salva, inclusive no limite, e volta ao padrão', async () => {
    await assertSucceeds(save('ana', { hidden: ['potty'], activities: ten }));
    await assertSucceeds(save('caio', null));
    await assertFails(save('vera', null));
    await assertFails(save('intruso', null));
  });
  test.each([
    ['esconder o sono', { hidden: ['sleep'], activities: [] }],
    ['campo a mais', { hidden: [], activities: [], x: 1 }],
    ['lista ausente', { hidden: [] }],
    ['11 atividades', { hidden: [], activities: [...ten, 'x'] }],
    ['última atividade longa', { hidden: [], activities: [...ten.slice(1), 'a'.repeat(41)] }],
    ['atividade que não é texto', { hidden: [], activities: [1] }],
  ])('recusa %s', (_, settings) => assertFails(save('ana', settings)));

  const nap = { start: 540, minutes: 60 };
  const routine = { wake: 420, bed: 1170, naps: Array(6).fill(nap) };
  const sleepPlan = { goal: 'settle', startedOn: '2026-12-01', done: ['safe', 'drowsy'] };
  test('ajustes no limite passam como no aplicativo e na restauração', async () => {
    const careSettings = {
      hidden: ['nursing', 'bottle', 'diaper', 'solids', 'temperature', 'medicine', 'potty'],
      activities: ten,
    };
    const night = { start: 1140, end: 420 };
    const sleepSettings = { awake: { min: 60, max: 90 }, adjust: 5, naps: 3, night };
    const done = ['safe', 'routine', 'drowsy', 'calm', 'quiet', 'daytime', 'cues', 'before'];
    const restored = doc(as('ana'), 'families/f/children/restaurada');
    await assertSucceeds(setDoc(restored, child('ana', { sleepSettings, careSettings })));
    const audit = { updatedBy: 'ana', updatedAt: now() };
    await assertSucceeds(
      updateDoc(restored, { ...audit, routine, sleepPlan: { ...sleepPlan, done } }),
    );
    await assertSucceeds(updateDoc(restored, { ...audit, name: 'a'.repeat(40) }));
    await assertSucceeds(updateDoc(restored, { ...audit, careSettings: null }));
    await assertSucceeds(updateDoc(restored, { ...audit, careSettings }));
    await assertFails(updateDoc(restored, { ...audit, routine: { ...routine, bed: 1 } }));
  });
  test('rotina e plano: quem edita apaga, o leitor não', async () => {
    await assertSucceeds(change('caio', { routine: null, sleepPlan: null }));
    await assertFails(change('vera', { routine: null }));
    await assertFails(change('intruso', { sleepPlan: null }));
  });
  test.each([
    ['rotina com 7 sonecas', { routine: { ...routine, naps: Array(7).fill(nap) } }],
    ['última soneca inválida', { routine: { ...routine, naps: [nap, { start: 540 }] } }],
    ['dormir de tarde', { routine: { ...routine, bed: 1019 } }],
    ['rotina com campo a mais', { routine: { ...routine, x: 1 } }],
    ['rotina em texto', { routine: 'x' }],
    ['rotina incompleta', { routine: { wake: 420, bed: 1170 } }],
    ['data inválida', { sleepPlan: { ...sleepPlan, startedOn: 'x' } }],
    ['um ajuste bom e outro ruim', { routine, sleepPlan: { ...sleepPlan, goal: 'x' } }],
    ['objetivo desconhecido', { sleepPlan: { ...sleepPlan, goal: 'x' } }],
    ['passo desconhecido', { sleepPlan: { ...sleepPlan, done: ['x'] } }],
    ['respostas de saúde no plano', { sleepPlan: { ...sleepPlan, concerns: ['fever'] } }],
  ])('recusa %s', (_, settings) => assertFails(change('ana', settings)));
});

describe('foto', () => {
  const save = (uid: string, extra = {}, id = 'avatar') =>
    setDoc(doc(as(uid), `families/f/children/c/media/${id}`), avatar(uid, extra));

  test('editor salva e remove', async () => {
    await assertSucceeds(save('caio'));
    await assertSucceeds(deleteDoc(doc(as('caio'), 'families/f/children/c/media/avatar')));
  });
  test('recusa leitor, outro nome, outro tipo, tamanho e campo extra', async () => {
    await assertFails(save('vera'));
    await assertFails(deleteDoc(doc(as('vera'), 'families/f/children/c/media/avatar')));
    await assertFails(save('ana', {}, 'outra'));
    await assertFails(save('ana', { dataUrl: 'data:image/svg+xml;base64,AAAA' }));
    await assertFails(save('ana', { dataUrl: `data:image/jpeg;base64,${'A'.repeat(80_000)}` }));
    await assertFails(save('ana', { gps: '0,0' }));
  });
  test('recusa foto de criança inexistente', () =>
    assertFails(
      setDoc(doc(as('ana'), 'families/f/children/fantasma/media/avatar'), avatar('ana')),
    ));
  test('aceita foto perto do limite', () =>
    assertSucceeds(save('ana', { dataUrl: `data:image/jpeg;base64,${'A'.repeat(79_000)}` })));
});

describe('fotos de registros e conquistas', () => {
  const MILESTONES = 'families/f/children/c/milestones';
  const milestone = (uid: string, extra = {}) => ({
    title: null,
    achievedOn: '2026-06-01',
    note: null,
    photo: false,
    createdBy: uid,
    createdAt: now(),
    updatedBy: uid,
    updatedAt: now(),
    schemaVersion: 1,
    ...extra,
  });
  const add = (uid: string, extra = {}, id = 'rola') =>
    setDoc(doc(as(uid), MILESTONES, id), milestone(uid, extra));
  const photo = (uid: string, id: string) =>
    setDoc(doc(as(uid), `families/f/children/c/media/${id}`), avatar(uid));

  test('foto de refeição e de conquista: editor salva e apaga; leitor só vê', async () => {
    for (const id of ['e-registro123', 'm-esconde-achou']) {
      await assertSucceeds(photo('caio', id));
      const path = `families/f/children/c/media/${id}`;
      await assertSucceeds(getDoc(doc(as('vera'), path)));
      await assertFails(getDoc(doc(as('intruso'), path)));
      await assertFails(photo('vera', id));
      await assertFails(deleteDoc(doc(as('vera'), path)));
      await assertSucceeds(deleteDoc(doc(as('ana'), path)));
    }
    for (const id of ['x-a', 'e-', 'e-a.b', `m-${'a'.repeat(41)}`])
      await assertFails(photo('ana', id));
  });
  test('dono e cuidador marcam, editam e apagam; leitor só vê; fora, nada', async () => {
    await assertSucceeds(add('ana'));
    const at = (uid: string) => doc(as(uid), MILESTONES, 'rola');
    const edit = (uid: string, extra = {}) =>
      updateDoc(at(uid), { note: 'ok', updatedBy: uid, updatedAt: now(), ...extra });
    await assertSucceeds(edit('caio'));
    await assertFails(edit('caio', { createdBy: 'caio' }));
    await assertFails(edit('vera'));
    await assertFails(edit('intruso'));
    await assertSucceeds(getDocs(collection(as('vera'), MILESTONES)));
    await assertFails(getDocs(collection(as('intruso'), MILESTONES)));
    await assertFails(getDoc(doc(anonymous(), MILESTONES, 'rola')));
    await assertFails(deleteDoc(at('vera')));
    await assertFails(deleteDoc(at('intruso')));
    await assertSucceeds(deleteDoc(at('caio')));
    await assertFails(add('vera'));
    await assertFails(add('intruso'));
    await assertSucceeds(add('caio', { title: 'Primeira viagem' }, 'a'.repeat(20)));
  });
  test.each([
    ['campo extra', { atraso: true }],
    ['data inválida', { achievedOn: '2026-02-31' }],
    ['data no futuro', { achievedOn: '2099-01-01' }],
    ['título longo', { title: 'a'.repeat(61) }],
    ['título vazio', { title: '' }],
    ['nota longa', { note: 'a'.repeat(501) }],
    ['foto dentro do registro', { photo: 'data:image/jpeg;base64,AAAA' }],
    ['autor falso', { createdBy: 'caio' }],
    ['data de criação forjada', { createdAt: Timestamp.fromMillis(0) }],
  ])('conquista com %s é recusada', (_, extra) => assertFails(add('ana', extra)));
  test('criança em exclusão não recebe conquista nem foto; quem saiu não lê', async () => {
    await env.withSecurityRulesDisabled((c) =>
      updateDoc(doc(c.firestore() as unknown as Firestore, 'families/f/children/c'), {
        deletingAt: now(),
      }),
    );
    await assertFails(add('ana'));
    await assertFails(photo('ana', 'e-registro123'));
    await env.withSecurityRulesDisabled((c) =>
      updateDoc(doc(c.firestore() as unknown as Firestore, 'families/f'), {
        'members.vera': deleteField(),
      }),
    );
    await assertFails(getDocs(collection(as('vera'), MILESTONES)));
  });
  test('registro e foto no mesmo lote: um recusado leva o outro', async () => {
    const db = as('ana');
    const batch = writeBatch(db);
    batch.set(doc(db, MILESTONES, 'rola'), milestone('ana', { achievedOn: '2099-01-01' }));
    batch.set(doc(db, 'families/f/children/c/media/m-rola'), avatar('ana'));
    await assertFails(batch.commit());
    const media = await getDoc(doc(db, 'families/f/children/c/media/m-rola'));
    expect(media.exists()).toBe(false);
  });
  test('identificador estranho e criança inexistente são recusados', async () => {
    await assertFails(add('ana', {}, 'a.b'));
    await assertFails(
      setDoc(doc(as('ana'), 'families/f/children/fantasma/milestones/rola'), milestone('ana')),
    );
  });
});

describe('registros e cronômetros', () => {
  const EVENTS = 'families/f/children/c/events';
  const TIMERS = 'families/f/children/c/timers';
  const ago = (minutes: number) => Timestamp.fromMillis(Date.now() - minutes * 60_000);
  const bottle = (uid: string, extra = {}) => ({
    type: 'bottle',
    startAt: ago(10),
    endAt: null,
    timeZone: 'America/Sao_Paulo',
    note: null,
    data: { amountMl: 90, milk: 'formula' },
    createdBy: uid,
    createdAt: now(),
    updatedBy: uid,
    updatedAt: now(),
    schemaVersion: 1,
    ...extra,
  });
  const other = (type: string, data: object, endAt: Timestamp | null = null) =>
    bottle('ana', { type, data, endAt });
  const measures = { weightG: null, heightMm: null, headMm: null };
  const medicine = { name: 'Remédio', dose: 2.5, unit: 'ml', nextAt: null };
  const meal = { foods: [{ name: 'Banana', acceptance: null }], symptoms: [], photo: false };
  const foods11 = Array.from({ length: 11 }, () => ({
    name: 'a'.repeat(40),
    acceptance: 'refused',
  }));
  const sleepData = { kind: 'nap', kindSource: 'auto', wakings: {} };
  const sleep = (uid: string, extra = {}) =>
    bottle(uid, { type: 'sleep', startAt: ago(60), endAt: ago(5), data: sleepData, ...extra });
  const startedAt = ago(60);
  /** Identificadores de cronômetro têm o formato gerado pelo Firestore. */
  const eid = (name: string) => name.padEnd(20, '0');
  const timer = (uid: string, eventId: string, extra = {}) => ({
    eventId,
    active: true,
    startAt: startedAt,
    timeZone: 'America/Sao_Paulo',
    data: sleepData,
    createdBy: uid,
    createdAt: startedAt,
    updatedBy: uid,
    updatedAt: now(),
    schemaVersion: 1,
    ...extra,
  });
  const add = (uid: string, data: object, id = 'n') => setDoc(doc(as(uid), EVENTS, id), data);
  test('edita refeição com 12 alimentos sem passar do limite de expressões', async () => {
    const full = { ...meal, foods: [...foods11, foods11[0]] };
    await assertSucceeds(add('ana', other('solids', full)));
    await assertSucceeds(
      updateDoc(doc(as('caio'), EVENTS, 'n'), {
        'data.foods': full.foods,
        note: 'a'.repeat(500),
        updatedBy: 'caio',
        updatedAt: now(),
      }),
    );
  });
  const seed = (path: string, data: object) =>
    env.withSecurityRulesDisabled((c) =>
      setDoc(doc(c.firestore() as unknown as Firestore, path), data),
    );

  test('dono e cuidador criam, editam e excluem; leitor só lê; fora, nada', async () => {
    for (const uid of ['ana', 'caio']) {
      await assertSucceeds(add(uid, bottle(uid), uid));
      const ref = doc(as(uid), EVENTS, uid);
      await assertSucceeds(updateDoc(ref, { note: 'ok', updatedBy: uid, updatedAt: now() }));
      await assertSucceeds(deleteDoc(ref));
    }
    await seed(`${EVENTS}/e`, bottle('ana'));
    await assertSucceeds(getDocs(collection(as('vera'), EVENTS)));
    await assertFails(add('vera', bottle('vera')));
    await assertFails(
      updateDoc(doc(as('vera'), EVENTS, 'e'), { note: 'x', updatedBy: 'vera', updatedAt: now() }),
    );
    await assertFails(deleteDoc(doc(as('vera'), EVENTS, 'e')));
    await assertFails(getDocs(collection(as('intruso'), EVENTS)));
    await assertFails(getDoc(doc(anonymous(), EVENTS, 'e')));
    await assertFails(add('intruso', bottle('intruso')));
    await assertFails(getDoc(doc(as('intruso'), TIMERS, 'sleep')));
    await assertFails(setDoc(doc(as('intruso'), TIMERS, 'sleep'), timer('intruso', eid('x'))));
    await assertFails(setDoc(doc(as('vera'), TIMERS, 'sleep'), timer('vera', eid('x'))));
  });

  test.each([
    ['sono', sleep('ana')],
    ['peito', sleep('ana', { type: 'nursing', data: { segments: [{ side: 'left' }] } })],
    ['mamadeira no limite', bottle('ana', { data: { amountMl: 500, milk: 'other' } })],
    [
      'fralda',
      bottle('ana', {
        type: 'diaper',
        data: { pee: true, poop: true, color: 'green', consistency: null },
      }),
    ],
    ['relógio 4 min adiantado', bottle('ana', { startAt: ago(-4) })],
    ['uma medida só', other('measurement', { ...measures, weightG: 5400 })],
    ['medidas nos limites', other('measurement', { weightG: 300, heightMm: 1300, headMm: 150 })],
    ['temperatura', other('temperature', { tenths: 375, site: 'axillary' })],
    ['remédio com fração', other('medicine', medicine)],
    ['remédio com próximo horário', other('medicine', { ...medicine, nextAt: 1_900_000_000_000 })],
    ['refeição', other('solids', meal)],
    ['refeição com 12 alimentos', other('solids', { ...meal, foods: [...foods11, foods11[0]] })],
    ['ordenha com fim', other('pumping', { leftMl: 60, rightMl: 50, totalMl: 110 }, ago(1))],
    ['ordenha só com total', other('pumping', { leftMl: null, rightMl: null, totalMl: 80 })],
    ['bruços', other('tummyTime', {}, ago(1))],
    ['contração', other('contraction', {}, ago(1))],
    ['banho', other('activity', { kind: 'bath', name: null })],
    ['atividade da família', other('activity', { kind: 'custom', name: 'Natação' }, ago(1))],
    ['penico sem resultado', other('potty', { pee: false, poop: false })],
    ['refeição com sintoma e foto', other('solids', { ...meal, symptoms: ['rash'], photo: true })],
  ])('aceita %s', (_, data) => assertSucceeds(add('ana', data)));

  test.each([
    ['tipo desconhecido', bottle('ana', { type: 'remedio' })],
    ['campo extra', bottle('ana', { cpf: '0' })],
    ['campo extra nos dados', bottle('ana', { data: { amountMl: 90, milk: 'other', x: 1 } })],
    ['0 ml', bottle('ana', { data: { amountMl: 0, milk: 'other' } })],
    ['501 ml', bottle('ana', { data: { amountMl: 501, milk: 'other' } })],
    ['ml fracionado', bottle('ana', { data: { amountMl: 90.5, milk: 'other' } })],
    ['mamadeira com fim', bottle('ana', { endAt: ago(1) })],
    ['futuro', bottle('ana', { startAt: ago(-10) })],
    ['medidas vazias', other('measurement', measures)],
    ['medidas sem um campo', other('measurement', { weightG: 5400, heightMm: 600 })],
    ['peso em quilos', other('measurement', { ...measures, weightG: 5.4 })],
    ['peso acima do limite', other('measurement', { ...measures, weightG: 40_001 })],
    ['temperatura fora do limite', other('temperature', { tenths: 451, site: 'oral' })],
    ['local desconhecido', other('temperature', { tenths: 375, site: 'pé' })],
    ['temperatura com fim', other('temperature', { tenths: 375, site: 'oral' }, ago(1))],
    ['remédio sem nome', other('medicine', { ...medicine, name: '' })],
    ['nome de remédio longo', other('medicine', { ...medicine, name: 'a'.repeat(61) })],
    ['dose zero', other('medicine', { ...medicine, dose: 0 })],
    ['dose em texto', other('medicine', { ...medicine, dose: '5' })],
    ['dose sugerida', other('medicine', { ...medicine, suggested: 5 })],
    ['unidade desconhecida', other('medicine', { ...medicine, unit: 'colher' })],
    ['ordenha com soma errada', other('pumping', { leftMl: 60, rightMl: 50, totalMl: 90 })],
    ['ordenha menor que o lado', other('pumping', { leftMl: 60, rightMl: null, totalMl: 50 })],
    ['ordenha zerada', other('pumping', { leftMl: 0, rightMl: 0, totalMl: 0 })],
    ['bruços sem fim', other('tummyTime', {})],
    ['contração com dado a mais', other('contraction', { forte: true }, ago(1))],
    ['bruços com dado a mais', other('tummyTime', { x: 1 }, ago(1))],
    ['banho com nome', other('activity', { kind: 'bath', name: 'x' })],
    ['atividade sem nome', other('activity', { kind: 'custom', name: null })],
    ['nome de atividade longo', other('activity', { kind: 'custom', name: 'a'.repeat(41) })],
    ['penico com fim', other('potty', { pee: true, poop: false }, ago(1))],
    ['refeição vazia', other('solids', { ...meal, foods: [] })],
    ['13 alimentos', other('solids', { ...meal, foods: Array(13).fill(meal.foods[0]) })],
    ['alimento sem nome', other('solids', { ...meal, foods: [{ name: '', acceptance: null }] })],
    ['último alimento inválido', other('solids', { ...meal, foods: [...foods11, { name: 1 }] })],
    ['alimento com campo extra', other('solids', { ...meal, foods: [{ ...meal.foods[0], x: 1 }] })],
    ['sintoma desconhecido', other('solids', { ...meal, symptoms: ['alergia'] })],
    ['refeição sem dizer se há foto', other('solids', { foods: meal.foods, symptoms: [] })],
    ['nota longa', bottle('ana', { note: 'a'.repeat(501) })],
    ['nota vazia', bottle('ana', { note: '' })],
    ['autor falso', bottle('ana', { createdBy: 'caio' })],
    ['editor falso', bottle('ana', { updatedBy: 'caio' })],
    ['sono sem fim', sleep('ana', { endAt: null })],
    ['sono invertido', sleep('ana', { startAt: ago(5), endAt: ago(60) })],
    ['sono de 49 h', sleep('ana', { startAt: ago(49 * 60 + 5) })],
    ['fim no futuro', sleep('ana', { endAt: ago(-10) })],
    [
      'despertares demais',
      sleep('ana', {
        data: {
          ...sleepData,
          wakings: Object.fromEntries(Array.from({ length: 51 }, (__, i) => [i, 1])),
        },
      }),
    ],
    ['peito sem trecho', sleep('ana', { type: 'nursing', data: { segments: [] } })],
    [
      'fralda sem nada',
      bottle('ana', {
        type: 'diaper',
        data: { pee: false, poop: false, color: null, consistency: null },
      }),
    ],
  ])('recusa %s', (_, data) => assertFails(add('ana', data)));

  test('cronômetro de ordenha e bruços só guarda o tempo, e vira o registro', async () => {
    const start = (kind: string, extra = {}) =>
      setDoc(doc(as('caio'), TIMERS, kind), timer('caio', eid('novo'), { data: {}, ...extra }));
    await assertFails(start('pumping', { data: { ml: 1 } }));
    await assertFails(start('banho'));
    await assertSucceeds(start('contraction'));
    await assertSucceeds(start('tummyTime'));
    // Outra pessoa encerra e mantém quem iniciou.
    await assertSucceeds(
      setDoc(doc(as('ana'), EVENTS, eid('novo')), {
        ...other('tummyTime', {}, ago(1)),
        startAt: startedAt,
        createdBy: 'caio',
        createdAt: startedAt,
      }),
    );
  });

  test('criança inexistente não recebe registro nem cronômetro', async () => {
    const ghost = 'families/f/children/fantasma';
    await assertFails(setDoc(doc(as('ana'), `${ghost}/events/e`), bottle('ana')));
    await assertFails(setDoc(doc(as('ana'), `${ghost}/timers/sleep`), timer('ana', eid('e'))));
  });

  test('editar não troca tipo nem autoria', async () => {
    await seed(`${EVENTS}/e`, bottle('ana'));
    const ref = doc(as('caio'), EVENTS, 'e');
    const audit = { updatedBy: 'caio', updatedAt: now() };
    await assertSucceeds(updateDoc(ref, { ...audit, 'data.amountMl': 120 }));
    await assertFails(updateDoc(ref, { ...audit, createdBy: 'caio' }));
    await assertFails(updateDoc(ref, { ...audit, createdAt: ago(1) }));
    await assertFails(updateDoc(ref, { ...audit, type: 'sleep', endAt: ago(1), data: sleepData }));
  });

  test('os dois encerram o mesmo sono: um só registro, com a autoria de quem iniciou', async () => {
    await assertSucceeds(setDoc(doc(as('ana'), TIMERS, 'sleep'), timer('ana', eid('n'))));
    const finish = async (uid: string) => {
      const data = sleep('ana', { updatedBy: uid, createdAt: startedAt });
      await assertSucceeds(add(uid, data, eid('n')));
      await assertSucceeds(
        updateDoc(doc(as(uid), TIMERS, 'sleep'), {
          active: false,
          updatedBy: uid,
          updatedAt: now(),
        }),
      );
    };
    await finish('caio');
    await finish('ana');
    expect((await getDocs(collection(as('ana'), EVENTS))).size).toBe(1);
  });

  test('a autoria de outra pessoa só vale para o registro do cronômetro dela', async () => {
    await seed(`${TIMERS}/sleep`, timer('ana', eid('n')));
    const forged = sleep('ana', { updatedBy: 'caio', createdAt: startedAt });
    await assertFails(add('caio', forged, 'outro'));
    await assertFails(add('caio', { ...forged, createdAt: ago(3) }, eid('n')));
    await assertFails(
      add('caio', { ...forged, type: 'nursing', data: { segments: [{ side: 'left' }] } }, eid('n')),
    );
  });

  test('cronômetro ativo não é substituído; encerrado, sim', async () => {
    await assertSucceeds(setDoc(doc(as('ana'), TIMERS, 'sleep'), timer('ana', eid('um'))));
    const caio = doc(as('caio'), TIMERS, 'sleep');
    await assertFails(setDoc(caio, timer('caio', eid('dois'))));
    await assertFails(updateDoc(caio, { createdBy: 'caio', updatedBy: 'caio', updatedAt: now() }));
    await assertSucceeds(updateDoc(caio, { active: false, updatedBy: 'caio', updatedAt: now() }));
    await assertFails(setDoc(caio, timer('ana', eid('dois'), { updatedBy: 'caio' })));
    await assertSucceeds(setDoc(caio, timer('caio', eid('dois'))));
    // Encerramento atrasado do primeiro sono não derruba o segundo.
    await assertFails(
      setDoc(doc(as('ana'), TIMERS, 'sleep'), timer('ana', eid('um'), { active: false })),
    );
    await assertFails(deleteDoc(caio));
  });

  test('alteração atrasada não se mistura ao cronômetro de outra pessoa', async () => {
    await seed(`${TIMERS}/sleep`, timer('caio', eid('dois')));
    const ref = doc(as('ana'), TIMERS, 'sleep');
    const change = { data: { ...sleepData, kind: 'night' }, updatedBy: 'ana', updatedAt: now() };
    await assertFails(updateDoc(ref, { ...change, eventId: eid('um') }));
    await assertSucceeds(updateDoc(ref, { ...change, eventId: eid('dois') }));
  });

  test('desfazer o encerramento é tudo ou nada', async () => {
    const undo = () => {
      const db = as('ana');
      const batch = writeBatch(db);
      batch.delete(doc(db, EVENTS, eid('um')));
      batch.update(doc(db, TIMERS, 'sleep'), {
        eventId: eid('um'),
        active: true,
        updatedBy: 'ana',
        updatedAt: now(),
      });
      return batch.commit();
    };
    await seed(`${EVENTS}/${eid('um')}`, sleep('ana'));
    await seed(`${TIMERS}/sleep`, timer('caio', eid('dois')));
    await assertFails(undo());
    expect((await getDoc(doc(as('ana'), EVENTS, eid('um')))).exists()).toBe(true);
    await seed(`${TIMERS}/sleep`, timer('ana', eid('um'), { active: false }));
    await assertSucceeds(undo());
  });

  test('cronômetro inválido é recusado', async () => {
    const start = (kind: string, extra: object) =>
      setDoc(doc(as('ana'), TIMERS, kind), timer('ana', eid('e'), extra));
    await assertFails(start('outro', {}));
    await assertFails(start('nursing', {}));
    await assertFails(start('sleep', { active: false }));
    await assertFails(start('sleep', { startAt: ago(-10) }));
    await assertFails(start('sleep', { extra: 1 }));
    await assertFails(start('sleep', { startAt: Timestamp.fromMillis(-1) }));
    await assertFails(start('sleep', { eventId: 'a/b' }));
    await assertFails(start('sleep', { eventId: 'curto' }));
    await seed(`${EVENTS}/${eid('existe')}`, bottle('ana'));
    await assertFails(start('sleep', { eventId: eid('existe') }));
    await assertSucceeds(start('sleep', {}));
  });
});

test('perfil só muda a seleção; o aceite é imutável', async () => {
  const ref = doc(as('ana'), 'users/ana');
  await assertSucceeds(updateDoc(ref, { activeChildId: 'd', updatedAt: now() }));
  await assertFails(updateDoc(ref, { privacyAcceptedAt: now(), updatedAt: now() }));
  await assertFails(updateDoc(ref, { familyIds: ['f', 'g'], updatedAt: now() }));
  await assertFails(updateDoc(ref, { activeChildId: 'e' }));
});

test('coleção desconhecida é negada', async () => {
  await assertFails(getDoc(doc(as('ana'), 'qualquer/x')));
  await assertFails(setDoc(doc(as('ana'), 'qualquer/x'), { a: 1 }));
});

describe('família, convites e exclusão', () => {
  const ID = 'a'.repeat(32);
  const INVITE = `families/f/invites/${ID}`;
  const hours = (n: number) => Timestamp.fromMillis(Date.now() - n * 3_600_000);
  const recent = () => ({ auth_time: Math.floor(Date.now() / 1000) - 30 });
  const old = () => ({ auth_time: Math.floor(Date.now() / 1000) - 3600 });
  const invite = (extra = {}) => ({
    email: 'bia@example.com',
    role: 'viewer',
    childId: 'c',
    invitedBy: 'ana',
    invitedByName: 'Ana',
    createdAt: now(),
    schemaVersion: 1,
    ...extra,
  });
  const put = (path: string, data: object) =>
    env.withSecurityRulesDisabled((c) =>
      setDoc(doc(c.firestore() as unknown as Firestore, path), data),
    );
  const patch = (path: string, data: object) =>
    env.withSecurityRulesDisabled((c) =>
      updateDoc(doc(c.firestore() as unknown as Firestore, path), data),
    );

  /** Lote que o aplicativo envia ao aceitar. */
  const join = (
    uid: string,
    {
      role = 'viewer',
      token = {},
      family: extra = {},
      keepInvite = false,
      noProfile = false,
      id = ID,
    }: {
      role?: string;
      token?: object;
      family?: object;
      keepInvite?: boolean;
      noProfile?: boolean;
      id?: string;
    } = {},
  ) => {
    const db = as(uid, token);
    const batch = writeBatch(db);
    batch.update(doc(db, 'families/f'), {
      [`members.${uid}`]: role,
      [`names.${uid}`]: 'Bia',
      joinedWith: id,
      updatedAt: now(),
      ...extra,
    });
    if (!noProfile)
      batch.set(doc(db, `users/${uid}`), profile({ familyIds: ['f'], activeFamilyId: 'f' }));
    if (!keepInvite) batch.delete(doc(db, `families/f/invites/${id}`));
    return batch.commit();
  };

  test('só o dono cria, lista e cancela convites', async () => {
    await assertSucceeds(setDoc(doc(as('ana'), INVITE), invite()));
    await assertSucceeds(getDocs(collection(as('ana'), 'families/f/invites')));
    for (const uid of ['caio', 'vera', 'intruso']) {
      const other = `families/f/invites/${'b'.repeat(32)}`;
      await assertFails(setDoc(doc(as(uid), other), invite({ invitedBy: uid })));
      await assertFails(getDocs(collection(as(uid), 'families/f/invites')));
      await assertFails(getDoc(doc(as(uid), INVITE)));
      await assertFails(deleteDoc(doc(as(uid), INVITE)));
    }
    await assertFails(updateDoc(doc(as('ana'), INVITE), { role: 'caregiver' }));
    await assertSucceeds(deleteDoc(doc(as('ana'), INVITE)));
  });

  test.each([
    { role: 'owner' },
    { email: 'Bia@example.com' },
    { email: 'sem-arroba' },
    { invitedBy: 'caio' },
    { createdAt: hours(-24) },
    { invitedByName: '' },
    { extra: 1 },
  ])('convite com %j é recusado', (extra) =>
    assertFails(setDoc(doc(as('ana'), INVITE), invite(extra))),
  );
  test('convite com identificador previsível é recusado', () =>
    assertFails(setDoc(doc(as('ana'), 'families/f/invites/1'), invite())));

  test('convidado lê, entra com o papel do convite e passa a ver a criança', async () => {
    await put(INVITE, invite());
    await assertFails(getDoc(doc(as('bia'), 'families/f/children/c')));
    await assertSucceeds(getDoc(doc(as('bia', { email: 'Bia@Example.com' }), INVITE)));
    await assertSucceeds(join('bia'));
    await assertSucceeds(getDoc(doc(as('bia'), 'families/f/children/c')));
    await assertFails(
      updateDoc(doc(as('bia'), 'families/f/children/c'), {
        name: 'X',
        updatedBy: 'bia',
        updatedAt: now(),
      }),
    );
  });

  test('convite só serve uma vez', async () => {
    await put(INVITE, invite());
    await assertSucceeds(join('bia'));
    await assertFails(join('outra', { token: { email: 'bia@example.com' } }));
  });
  test('dois usos ao mesmo tempo: só um passa', async () => {
    await put(INVITE, invite());
    const results = await Promise.allSettled([
      join('bia'),
      join('outra', { token: { email: 'bia@example.com' } }),
    ]);
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
  });

  test('entrar é recusado fora do combinado', async () => {
    await put(INVITE, invite());
    await assertFails(join('intruso'));
    await assertFails(join('bia', { role: 'caregiver' }));
    await assertFails(join('bia', { role: 'owner' }));
    await assertFails(join('bia', { keepInvite: true }));
    await assertFails(join('bia', { noProfile: true }));
    await assertFails(join('bia', { id: 'b'.repeat(32) }));
    await assertFails(join('bia', { token: { email_verified: false } }));
    await assertFails(join('bia', { family: { ownerId: 'bia' } }));
    await assertFails(join('bia', { family: { 'members.cumplice': 'caregiver' } }));
    await assertFails(join('bia', { family: { 'members.caio': 'viewer' } }));
    await assertFails(join('bia', { family: { 'names.ana': 'Outra' } }));
    await assertSucceeds(join('bia'));
  });
  test('convite vencido, de ex-dono ou de família em exclusão não vale', async () => {
    await put(INVITE, invite({ createdAt: hours(73) }));
    await assertFails(join('bia'));
    await put(INVITE, invite({ invitedBy: 'caio' }));
    await assertFails(join('bia'));
    await put(INVITE, invite({ createdAt: hours(71) }));
    await patch('families/f', { deletingAt: now() });
    await assertFails(join('bia'));
  });
  test('quem já tem família não entra em outra', async () => {
    await put(INVITE, invite());
    await put('users/bia', profile());
    await assertFails(join('bia'));
    await assertFails(join('bia', { noProfile: true }));
  });

  const change = (uid: string, data: object, token = {}) =>
    updateDoc(doc(as(uid, token), 'families/f'), { updatedAt: now(), ...data });

  test('dono muda papel e remove; removido perde acesso na hora', async () => {
    await assertSucceeds(change('ana', { 'members.vera': 'caregiver' }));
    await patch('families/f', { 'names.caio': 'Caio' });
    await assertFails(change('ana', { 'members.caio': deleteField() }));
    await assertSucceeds(
      change('ana', { 'members.caio': deleteField(), 'names.caio': deleteField() }),
    );
    await assertFails(getDoc(doc(as('caio'), 'families/f')));
    await assertFails(getDocs(collection(as('caio'), 'families/f/children')));
  });
  test('dono não inclui sem convite, não cria outro dono nem fica sem dono', async () => {
    await assertFails(change('ana', { 'members.bia': 'viewer' }));
    await assertFails(change('ana', { 'members.caio': 'owner' }));
    await assertFails(change('ana', { 'members.caio': 'admin' }));
    await assertFails(change('ana', { 'members.ana': 'viewer' }));
    await assertFails(change('ana', { 'members.ana': deleteField(), 'names.ana': deleteField() }));
    await assertFails(change('ana', { 'members.caio': 'viewer', 'members.vera': 'caregiver' }));
    await assertFails(change('ana', { 'names.vera': 'Apelido' }));
    await assertFails(change('ana', { timeZone: 'UTC' }));
  });
  test('cuidador e leitor não gerenciam ninguém', async () => {
    for (const uid of ['caio', 'vera', 'intruso']) {
      await assertFails(change(uid, { 'members.vera': 'caregiver' }));
      const other = uid === 'caio' ? 'vera' : 'caio';
      await assertFails(change(uid, { [`members.${other}`]: deleteField() }));
      await assertFails(change(uid, { ownerId: uid, [`members.${uid}`]: 'owner' }));
      await assertFails(change(uid, { deletingAt: now() }));
    }
  });
  test('cada um muda só o próprio nome', async () => {
    await assertSucceeds(change('vera', { 'names.vera': 'Vera' }));
    await assertFails(change('vera', { 'names.caio': 'X' }));
    await assertFails(change('vera', { 'names.vera': 'a'.repeat(41) }));
    await assertFails(change('intruso', { 'names.intruso': 'X' }));
  });

  test('propriedade só passa para um membro, e o antigo dono vira cuidador', async () => {
    const give = (to: string, mine = 'caregiver', token: object = recent()) =>
      change('ana', { ownerId: to, [`members.${to}`]: 'owner', 'members.ana': mine }, token);
    await assertFails(give('caio', 'caregiver', old()));
    await assertFails(give('bia'));
    await assertFails(give('caio', 'owner'));
    await assertFails(change('ana', { ownerId: 'caio' }, recent()));
    await assertSucceeds(give('caio'));
    await assertFails(change('ana', { 'members.vera': 'caregiver' }));
    await assertSucceeds(change('caio', { 'members.vera': 'caregiver' }));
  });

  const leave = (uid: string, keepProfile = false) => {
    const db = as(uid);
    const batch = writeBatch(db);
    batch.update(doc(db, 'families/f'), {
      [`members.${uid}`]: deleteField(),
      [`names.${uid}`]: deleteField(),
      updatedAt: now(),
    });
    if (!keepProfile) batch.delete(doc(db, `users/${uid}`));
    return batch.commit();
  };
  test('membro sai levando o próprio perfil; dono não sai', async () => {
    await put('users/caio', profile({ familyIds: ['f'], activeFamilyId: 'f' }));
    await assertFails(deleteDoc(doc(as('caio'), 'users/caio')));
    await assertFails(leave('caio', true));
    await assertSucceeds(leave('caio'));
    await assertFails(getDoc(doc(as('caio'), 'families/f')));
    await assertFails(leave('ana'));
  });
  test('membro sai mesmo com a exclusão da família parada no meio, sem conseguir cancelá-la', async () => {
    await put('users/vera', profile({ familyIds: ['f'], activeFamilyId: 'f' }));
    await patch('families/f', { deletingAt: now() });
    await assertFails(change('vera', { deletingAt: deleteField() }));
    await assertFails(change('ana', { deletingAt: deleteField() }, recent()));
    await assertSucceeds(leave('vera'));
  });
  test('removido apaga o próprio perfil, e só o próprio', async () => {
    await put('users/bia', profile({ familyIds: ['f'], activeFamilyId: 'f' }));
    await assertFails(deleteDoc(doc(as('caio'), 'users/bia')));
    await assertSucceeds(deleteDoc(doc(as('bia'), 'users/bia')));
  });
  test('cada um apaga só a própria liberação', async () => {
    await assertFails(deleteDoc(doc(as('caio'), 'access/ana@example.com')));
    await assertSucceeds(deleteDoc(doc(as('ana'), 'access/ana@example.com')));
  });

  const CHILD = 'families/f/children/c';
  const markChild = (uid: string, token: object) =>
    updateDoc(doc(as(uid, token), CHILD), {
      deletingAt: now(),
      updatedBy: uid,
      updatedAt: now(),
    });
  const bottle = (uid: string) => ({
    type: 'bottle',
    startAt: hours(1),
    endAt: null,
    timeZone: 'America/Sao_Paulo',
    note: null,
    data: { amountMl: 90, milk: 'formula' },
    createdBy: uid,
    createdAt: now(),
    updatedBy: uid,
    updatedAt: now(),
    schemaVersion: 1,
  });

  test('apagar criança: só o dono, com login recente, e nada novo entra depois', async () => {
    await put(`${CHILD}/events/e`, bottle('caio'));
    await put(`${CHILD}/timers/sleep`, { active: false });
    await assertFails(markChild('caio', recent()));
    await assertFails(markChild('ana', old()));
    await assertFails(deleteDoc(doc(as('ana', recent()), `${CHILD}/timers/sleep`)));
    await assertSucceeds(markChild('ana', recent()));
    await assertFails(setDoc(doc(as('caio'), `${CHILD}/events/novo`), bottle('caio')));
    await assertFails(setDoc(doc(as('caio'), `${CHILD}/media/avatar`), avatar('caio')));
    await assertFails(
      updateDoc(doc(as('caio'), CHILD), { name: 'X', updatedBy: 'caio', updatedAt: now() }),
    );
    await assertFails(deleteDoc(doc(as('caio'), CHILD)));
    for (const uid of ['caio', 'ana'])
      for (const deletingAt of [deleteField(), now()])
        await assertFails(
          updateDoc(doc(as(uid, recent()), CHILD), {
            deletingAt,
            updatedBy: uid,
            updatedAt: now(),
          }),
        );
    // Retomar mais tarde não pede novo login.
    const db = as('ana', old());
    await assertSucceeds(deleteDoc(doc(db, `${CHILD}/events/e`)));
    await assertSucceeds(deleteDoc(doc(db, `${CHILD}/timers/sleep`)));
    await assertSucceeds(deleteDoc(doc(db, `${CHILD}/media/avatar`)));
    await assertSucceeds(deleteDoc(doc(db, CHILD)));
  });

  test('apagar família: trava os outros, limpa tudo e leva o perfil do dono', async () => {
    await put(`${CHILD}/events/e`, bottle('caio'));
    await put(INVITE, invite());
    await assertFails(deleteDoc(doc(as('ana', recent()), 'families/f')));
    const mark = (token: object) =>
      updateDoc(doc(as('ana', token), 'families/f'), { deletingAt: now(), updatedAt: now() });
    await assertFails(mark(old()));
    await assertSucceeds(mark(recent()));
    await assertFails(setDoc(doc(as('caio'), `${CHILD}/events/novo`), bottle('caio')));
    await assertFails(setDoc(doc(as('ana'), 'families/f/children/n'), child('ana')));
    const db = as('ana', old());
    for (const path of [`${CHILD}/events/e`, `${CHILD}/media/avatar`, CHILD, INVITE])
      await assertSucceeds(deleteDoc(doc(db, path)));
    await assertFails(deleteDoc(doc(as('caio'), 'families/f')));
    const batch = writeBatch(db);
    batch.delete(doc(db, 'families/f'));
    batch.delete(doc(db, 'users/ana'));
    await assertSucceeds(batch.commit());
  });

  test('lote de 300 exclusões cabe no limite de consultas das regras', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore() as unknown as Firestore;
      const batch = writeBatch(db);
      for (let i = 0; i < 300; i++) batch.set(doc(db, `${CHILD}/events/e${i}`), bottle('caio'));
      await batch.commit();
    });
    const db = as('ana');
    const batch = writeBatch(db);
    for (let i = 0; i < 300; i++) batch.delete(doc(db, `${CHILD}/events/e${i}`));
    await assertSucceeds(batch.commit());
  });
});
