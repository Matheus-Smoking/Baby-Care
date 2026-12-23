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
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest';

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
    batch.update(doc(db, 'users/ana'), { activeFamilyId: 'outra', updatedAt: now() });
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
    await updateDoc(doc(db, 'users/intruso'), { activeFamilyId: 'f', updatedAt: now() });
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
  test('criança e família ainda não podem ser excluídas pelo app', async () => {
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

  test('autoria original é imutável', async () => {
    const ref = doc(as('caio'), 'families/f/children/c');
    const base = { updatedBy: 'caio', updatedAt: now() };
    await assertFails(updateDoc(ref, { ...base, createdBy: 'caio' }));
    await assertFails(updateDoc(ref, { ...base, createdAt: now() }));
    await assertFails(updateDoc(ref, { name: 'X', updatedAt: now(), updatedBy: 'ana' }));
  });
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
