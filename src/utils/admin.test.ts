import assert from 'node:assert/strict';
import test from 'node:test';
import {isAccessDeniedRpcError} from '../services/admin';
import type {AdminUserRow} from '../types';
import {
  buildAdminUsersCSV,
  computeAdminSummary,
  filterAndSortAdminUsers,
  formatAdminDateBR,
  formatRelativeAccessPT,
  normalizeDailySeries,
} from './admin';

const NOW_MS = Date.parse('2026-12-01T15:00:00.000Z');

const SAMPLE_USERS: AdminUserRow[] = [
  {
    user_id: 'u1',
    email: 'maria@exemplo.com',
    cadastrado_em: '2026-11-29T10:00:00.000Z', // 2 dias atrás (novo 7d, ativo 7d)
    email_confirmado: true,
    primeiro_acesso: '2026-11-29T10:05:00.000Z',
    ultimo_acesso: '2026-11-30T15:00:00.000Z', // 1 dia atrás
    total_acessos: 5,
    dias_ativos: 2,
    acessos_30d: 5,
    usos_ia_30d: 3,
  },
  {
    user_id: 'u2',
    email: 'joao@exemplo.com',
    cadastrado_em: '2026-10-10T10:00:00.000Z', // antigo
    email_confirmado: false,
    primeiro_acesso: '2026-10-10T10:05:00.000Z',
    ultimo_acesso: '2026-10-15T10:00:00.000Z', // > 30 dias inativo
    total_acessos: 12,
    dias_ativos: 4,
    acessos_30d: 0,
    usos_ia_30d: 0,
  },
  {
    user_id: 'u3',
    email: 'ana@exemplo.com',
    cadastrado_em: '2026-11-20T10:00:00.000Z', // 11 dias atrás
    email_confirmado: true,
    primeiro_acesso: '2026-11-20T10:05:00.000Z',
    ultimo_acesso: '2026-11-28T15:00:00.000Z', // 3 dias atrás (ativo 7d)
    total_acessos: 9,
    dias_ativos: 6,
    acessos_30d: 9,
    usos_ia_30d: 4,
    plano: 'pro',
    pro_ate: '2027-12-01',
  },
];

test('computeAdminSummary calcula totais, novos 7d, ativos 7d, acessos 30d e assinantes Pro ativos', () => {
  const summary = computeAdminSummary(SAMPLE_USERS, NOW_MS);
  assert.deepEqual(summary, {
    totalUsers: 3,
    newLast7Days: 1,
    activeLast7Days: 2,
    accessesLast30Days: 14,
    activeProUsers: 1,
  });
});

test('filterAndSortAdminUsers filtra por e-mail, ativos 7d, inativos 30d+ e ordena por cadastro mais recente', () => {
  const defaultOrder = filterAndSortAdminUsers(SAMPLE_USERS, {
    searchQuery: '',
    filter: 'todos',
    sortField: 'cadastrado_em',
    sortDirection: 'desc',
    nowMs: NOW_MS,
  });
  assert.deepEqual(
    defaultOrder.map((u) => u.user_id),
    ['u1', 'u3', 'u2']
  );

  const ativos7d = filterAndSortAdminUsers(SAMPLE_USERS, {
    searchQuery: '',
    filter: 'ativos_7d',
    sortField: 'cadastrado_em',
    sortDirection: 'desc',
    nowMs: NOW_MS,
  });
  assert.deepEqual(
    ativos7d.map((u) => u.user_id),
    ['u1', 'u3']
  );

  const inativos30d = filterAndSortAdminUsers(SAMPLE_USERS, {
    searchQuery: '',
    filter: 'inativos_30d',
    sortField: 'cadastrado_em',
    sortDirection: 'desc',
    nowMs: NOW_MS,
  });
  assert.deepEqual(
    inativos30d.map((u) => u.user_id),
    ['u2']
  );

  const searched = filterAndSortAdminUsers(SAMPLE_USERS, {
    searchQuery: 'JOAO',
    filter: 'todos',
    sortField: 'email',
    sortDirection: 'asc',
    nowMs: NOW_MS,
  });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].user_id, 'u2');
});

test('formatRelativeAccessPT e formatAdminDateBR formatam datas em português do Brasil', () => {
  assert.equal(formatRelativeAccessPT('2026-11-30T15:00:00.000Z', NOW_MS), 'há 1 dia');
  assert.equal(formatRelativeAccessPT('2026-11-29T15:00:00.000Z', NOW_MS), 'há 2 dias');
  assert.equal(formatRelativeAccessPT(null, NOW_MS), 'nunca');
  assert.equal(formatAdminDateBR('2026-11-29'), '29/11/2026');
});

test('buildAdminUsersCSV gera CSV com BOM, colunas Plano e Pro até e selo de não confirmado', () => {
  const csv = buildAdminUsersCSV(SAMPLE_USERS, NOW_MS);
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.equal(csv.includes('E-mail;Status e-mail;Plano;Pro até;Cadastro;'), true);
  assert.equal(csv.includes('joao@exemplo.com;Não confirmado;Grátis;-;'), true);
  assert.equal(csv.includes('ana@exemplo.com;Confirmado;Pro;01/12/2027;'), true);
});

test('normalizeDailySeries ordena os dias em ordem crescente', () => {
  const series = normalizeDailySeries([
    {dia: '2026-12-01', usuarios_ativos: 5, acessos: 12, novos_usuarios: 2},
    {dia: '2026-11-30', usuarios_ativos: 3, acessos: 8, novos_usuarios: 1},
  ]);
  assert.deepEqual(
    series.map((s) => s.dia),
    ['2026-11-30', '2026-12-01']
  );
});

test('isAccessDeniedRpcError identifica erro 42501 / acesso negado', () => {
  assert.equal(isAccessDeniedRpcError({code: '42501', message: 'acesso negado'}), true);
  assert.equal(isAccessDeniedRpcError({code: 'P0001', message: 'Acesso negado'}), true);
  assert.equal(isAccessDeniedRpcError({code: '500', message: 'timeout'}), false);
});
