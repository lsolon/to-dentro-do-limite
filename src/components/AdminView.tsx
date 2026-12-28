import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Crown,
  Download,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react';
import {
  AdminAccessDeniedError,
  type AdminOrigemRow,
  cancelAdminPro,
  fetchAdminDailyAccess,
  fetchAdminOrigens,
  fetchAdminUsers,
  grantAdminPro,
} from '../services/admin';
import {downloadTextFile} from '../services/export';
import type {AdminDailyAccessRow, AdminUserRow} from '../types';
import {
  type AdminSortField,
  type AdminUserFilter,
  buildAdminUsersCSV,
  computeAdminSummary,
  filterAndSortAdminUsers,
  formatAdminDateBR,
  formatAdminDateTimeBR,
  formatRelativeAccessPT,
  normalizeDailySeries,
  type SortDirection,
} from '../utils/admin';

interface AdminViewProps {
  onAccessDenied: () => void;
  onPlanChanged?: () => void;
}

const FILTER_OPTIONS: Array<{id: AdminUserFilter; label: string}> = [
  {id: 'todos', label: 'Todos'},
  {id: 'ativos_7d', label: 'Ativos 7d'},
  {id: 'inativos_30d', label: 'Inativos há 30d+'},
];

const TABLE_COLUMNS: Array<{
  field: AdminSortField;
  label: string;
  align?: 'left' | 'right';
}> = [
  {field: 'email', label: 'E-mail', align: 'left'},
  {field: 'plano', label: 'Plano', align: 'left'},
  {field: 'pro_ate', label: 'Pro até', align: 'left'},
  {field: 'cadastrado_em', label: 'Cadastro', align: 'left'},
  {field: 'ultimo_acesso', label: 'Último acesso', align: 'left'},
  {field: 'total_acessos', label: 'Acessos', align: 'right'},
  {field: 'dias_ativos', label: 'Dias ativos', align: 'right'},
  {field: 'acessos_30d', label: 'Acessos 30d', align: 'right'},
  {field: 'usos_ia_30d', label: 'IA 30d', align: 'right'},
];

export const AdminView: React.FC<AdminViewProps> = ({onAccessDenied, onPlanChanged}) => {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [dailySeries, setDailySeries] = useState<AdminDailyAccessRow[]>([]);
  const [origens, setOrigens] = useState<AdminOrigemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<AdminUserFilter>('todos');
  const [sortField, setSortField] = useState<AdminSortField>('cadastrado_em');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const [grantTarget, setGrantTarget] = useState<AdminUserRow | null>(null);
  const [grantMeses, setGrantMeses] = useState<string>('12');
  const [grantObs, setGrantObs] = useState<string>('');
  const [cancelTarget, setCancelTarget] = useState<AdminUserRow | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const svgRef = useRef<SVGSVGElement | null>(null);
  const onAccessDeniedRef = useRef(onAccessDenied);
  onAccessDeniedRef.current = onAccessDenied;

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg('');

    try {
      const [usersData, dailyData, origensData] = await Promise.all([
        fetchAdminUsers(),
        fetchAdminDailyAccess(30),
        fetchAdminOrigens(),
      ]);
      setOrigens(origensData);
      setUsers(usersData);
      setDailySeries(normalizeDailySeries(dailyData));
    } catch (err) {
      if (err instanceof AdminAccessDeniedError) {
        onAccessDeniedRef.current();
        return;
      }
      setErrorMsg('Não foi possível carregar. Tentar de novo');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const summary = useMemo(() => computeAdminSummary(users), [users]);

  const filteredUsers = useMemo(
    () =>
      filterAndSortAdminUsers(users, {
        searchQuery,
        filter,
        sortField,
        sortDirection,
      }),
    [users, searchQuery, filter, sortField, sortDirection]
  );

  const handleSort = (field: AdminSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'email' ? 'asc' : 'desc');
    }
  };

  const handleExportCSV = () => {
    const csv = buildAdminUsersCSV(filteredUsers);
    const today = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      csv,
      `usuarios-to-dentro-do-limite-${today}.csv`,
      'text/csv;charset=utf-8;'
    );
  };

  const handleConfirmGrantPro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantTarget) return;
    setActionError('');
    setActionNotice('');
    setActionBusy(true);
    try {
      const meses = Number(grantMeses) || 12;
      await grantAdminPro(grantTarget.email, meses, grantObs);
      setActionNotice(`Plano Pro liberado para ${grantTarget.email} (${meses} meses).`);
      setGrantTarget(null);
      setGrantObs('');
      await loadData(true);
      onPlanChanged?.();
    } catch (err) {
      if (err instanceof AdminAccessDeniedError) {
        onAccessDeniedRef.current();
        return;
      }
      setActionError(err instanceof Error ? err.message : 'Não foi possível liberar o Pro.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmCancelPro = async () => {
    if (!cancelTarget) return;
    setActionError('');
    setActionNotice('');
    setActionBusy(true);
    try {
      await cancelAdminPro(cancelTarget.email);
      setActionNotice(`Plano Pro cancelado para ${cancelTarget.email}.`);
      setCancelTarget(null);
      await loadData(true);
      onPlanChanged?.();
    } catch (err) {
      if (err instanceof AdminAccessDeniedError) {
        onAccessDeniedRef.current();
        return;
      }
      setActionError(err instanceof Error ? err.message : 'Não foi possível cancelar o Pro.');
    } finally {
      setActionBusy(false);
    }
  };

  // Configuração do gráfico SVG (últimos 30 dias)
  const chartDims = {
    width: 720,
    height: 240,
    padLeft: 38,
    padRight: 16,
    padTop: 20,
    padBottom: 34,
  };
  const plotW = chartDims.width - chartDims.padLeft - chartDims.padRight;
  const plotH = chartDims.height - chartDims.padTop - chartDims.padBottom;

  const maxY = useMemo(() => {
    let highest = 1;
    for (const d of dailySeries) {
      if (d.acessos > highest) highest = d.acessos;
      if (d.usuarios_ativos > highest) highest = d.usuarios_ativos;
    }
    return highest;
  }, [dailySeries]);

  const handleChartPointerMove = (clientX: number) => {
    if (!svgRef.current || dailySeries.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = ((clientX - rect.left) / rect.width) * chartDims.width;
    const clampedX = Math.max(chartDims.padLeft, Math.min(chartDims.width - chartDims.padRight, relX));
    const slotW = plotW / dailySeries.length;
    const idx = Math.min(
      dailySeries.length - 1,
      Math.max(0, Math.floor((clampedX - chartDims.padLeft) / slotW))
    );
    setHoveredDayIdx(idx);
  };

  const activeDay = hoveredDayIdx !== null ? dailySeries[hoveredDayIdx] ?? null : null;

  const linePoints = useMemo(() => {
    if (dailySeries.length === 0) return '';
    const slotW = plotW / dailySeries.length;
    return dailySeries
      .map((d, idx) => {
        const cx = chartDims.padLeft + idx * slotW + slotW / 2;
        const cy = chartDims.padTop + plotH - (d.usuarios_ativos / maxY) * plotH;
        return `${cx.toFixed(1)},${cy.toFixed(1)}`;
      })
      .join(' ');
  }, [dailySeries, maxY, plotH, plotW, chartDims.padLeft, chartDims.padTop]);

  return (
    <div className="space-y-6">
      {/* Faixa discreta no topo identificando a área administrativa */}
      <div className="flex items-center justify-between rounded-2xl border border-violet-200 bg-violet-50/80 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#5B21B6]">
        <span className="inline-flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Área do administrador</span>
        </span>
        <span className="hidden font-semibold normal-case tracking-normal text-slate-600 sm:inline">
          Apenas métricas de acesso e uso
        </span>
      </div>

      {/* Cabeçalho + ações */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Painel do administrador
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Visão geral de cadastros, frequência de uso e consumo da leitura automática.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading || refreshing}
            onClick={() => void loadData(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 text-[#6D28D9] ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Atualizar</span>
          </button>

          <button
            type="button"
            disabled={loading || filteredUsers.length === 0}
            onClick={handleExportCSV}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-bold text-white hover:bg-[#5B21B6] disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* Estado de erro */}
      {errorMsg && !loading && (
        <section
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-red-200 bg-red-50 p-6 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-extrabold text-red-900">
                Não foi possível carregar. Tentar de novo
              </h2>
              <p className="mt-0.5 text-sm text-red-800">
                Verifique sua conexão e tente atualizar os dados.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadData(false)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Tentar de novo</span>
          </button>
        </section>
      )}

      {/* Estado de carregamento (skeleton) */}
      {loading && (
        <div aria-busy="true" aria-label="Carregando painel do administrador" className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-28 animate-pulse rounded-3xl border border-[#E9E5F2] bg-white p-5"
              >
                <div className="h-3 w-24 rounded bg-slate-200" />
                <div className="mt-3 h-7 w-16 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-20 rounded bg-slate-100" />
              </div>
            ))}
          </div>

          <div className="h-72 animate-pulse rounded-3xl border border-[#E9E5F2] bg-white p-6">
            <div className="h-5 w-48 rounded bg-slate-200" />
            <div className="mt-4 h-48 rounded-2xl bg-slate-100" />
          </div>

          <div className="space-y-3 rounded-3xl border border-[#E9E5F2] bg-white p-6">
            <div className="h-10 w-full rounded-xl bg-slate-100" />
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        </div>
      )}

      {/* Estado vazio */}
      {!loading && !errorMsg && users.length === 0 && (
        <section className="rounded-3xl border border-[#E9E5F2] bg-white p-10 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-[#6D28D9]">
            <Users className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-xl font-extrabold text-slate-900">
            Ninguém se cadastrou ainda
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Assim que novas pessoas criarem conta no aplicativo, os números aparecerão aqui.
          </p>
        </section>
      )}

      {/* Conteúdo principal */}
      {!loading && !errorMsg && users.length > 0 && (
        <>
          {actionNotice && (
            <div
              role="status"
              className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900"
            >
              {actionNotice}
            </div>
          )}

          {/* Cartões no topo */}
          <section aria-label="Resumo de usuários e acessos" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="min-w-0 rounded-3xl border border-[#E9E5F2] bg-white p-4 shadow-sm sm:p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Usuários cadastrados
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 font-mono-nums sm:text-3xl">
                {summary.totalUsers}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">Total de contas</p>
            </div>

            <div className="min-w-0 rounded-3xl border border-[#E9E5F2] bg-white p-4 shadow-sm sm:p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-[#6D28D9]">
                Novos (7 dias)
              </p>
              <p className="mt-1 text-2xl font-extrabold text-[#6D28D9] font-mono-nums sm:text-3xl">
                {summary.newLast7Days}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">Cadastros recentes</p>
            </div>

            <div className="min-w-0 rounded-3xl border border-[#E9E5F2] bg-white p-4 shadow-sm sm:p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                Ativos (7 dias)
              </p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700 font-mono-nums sm:text-3xl">
                {summary.activeLast7Days}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">Acessaram na semana</p>
            </div>

            <div className="min-w-0 rounded-3xl border border-[#E9E5F2] bg-white p-4 shadow-sm sm:p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Acessos (30 dias)
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 font-mono-nums sm:text-3xl">
                {summary.accessesLast30Days}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">Soma no último mês</p>
            </div>

            <div className="col-span-2 min-w-0 rounded-3xl border border-[#DDD6FE] bg-violet-50/60 p-4 shadow-sm sm:p-5 lg:col-span-1">
              <p className="text-xs font-bold uppercase tracking-wide text-[#5300B7]">
                Assinantes Pro ativos
              </p>
              <p className="mt-1 text-2xl font-extrabold text-[#5300B7] font-mono-nums sm:text-3xl">
                {summary.activeProUsers}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">Planos Pro vigentes</p>
            </div>
          </section>

          {/* Gráfico de acessos por dia (últimos 30 dias) */}
          <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Acessos e usuários ativos (últimos 30 dias)
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-4 text-xs font-bold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-sm bg-[#8B5CF6]" aria-hidden="true" />
                    <span>Barras: Acessos</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 bg-emerald-600" aria-hidden="true" />
                    <span>Linha: Usuários ativos</span>
                  </span>
                </div>
              </div>

              {/* Tooltip fixo/interativo com dia, acessos, ativos e novos */}
              <div
                aria-live="polite"
                className="min-h-[44px] rounded-2xl border border-[#E9E5F2] bg-[#FAF9FC] px-4 py-2 text-xs text-slate-700"
              >
                {activeDay ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold">
                    <span className="font-extrabold text-slate-900">
                      {formatAdminDateBR(activeDay.dia)}
                    </span>
                    <span className="text-[#6D28D9]">
                      Acessos: <strong className="font-mono-nums">{activeDay.acessos}</strong>
                    </span>
                    <span className="text-emerald-700">
                      Ativos:{' '}
                      <strong className="font-mono-nums">{activeDay.usuarios_ativos}</strong>
                    </span>
                    <span className="text-slate-800">
                      Novos:{' '}
                      <strong className="font-mono-nums">{activeDay.novos_usuarios}</strong>
                    </span>
                  </div>
                ) : (
                  <span className="text-slate-500">
                    Passe o mouse ou toque em um dia no gráfico para ver acessos, ativos e novos.
                  </span>
                )}
              </div>
            </div>

            {dailySeries.length === 0 ? (
              <p className="mt-6 text-center text-sm text-slate-500">
                Ainda não há histórico diário de acessos para exibir.
              </p>
            ) : (
              <div className="mt-4">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${chartDims.width} ${chartDims.height}`}
                  role="img"
                  aria-label="Gráfico de barras de acessos e linha de usuários ativos nos últimos 30 dias"
                  className="h-56 w-full select-none touch-pan-y"
                  onMouseMove={(e) => handleChartPointerMove(e.clientX)}
                  onMouseLeave={() => setHoveredDayIdx(null)}
                  onTouchStart={(e) => {
                    if (e.touches[0]) handleChartPointerMove(e.touches[0].clientX);
                  }}
                  onTouchMove={(e) => {
                    if (e.touches[0]) handleChartPointerMove(e.touches[0].clientX);
                  }}
                >
                  {/* Linhas horizontais de grade */}
                  {[0, 0.5, 1].map((frac) => {
                    const y = chartDims.padTop + plotH * (1 - frac);
                    const labelVal = Math.round(maxY * frac);
                    return (
                      <g key={frac}>
                        <line
                          x1={chartDims.padLeft}
                          y1={y}
                          x2={chartDims.width - chartDims.padRight}
                          y2={y}
                          stroke="#E9E5F2"
                          strokeDasharray={frac === 0 ? undefined : '4 4'}
                        />
                        <text
                          x={chartDims.padLeft - 6}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-slate-400 text-[10px] font-semibold"
                        >
                          {labelVal}
                        </text>
                      </g>
                    );
                  })}

                  {/* Barras de acessos por dia */}
                  {dailySeries.map((d, idx) => {
                    const slotW = plotW / dailySeries.length;
                    const barW = Math.max(4, slotW * 0.62);
                    const x = chartDims.padLeft + idx * slotW + (slotW - barW) / 2;
                    const barH = (d.acessos / maxY) * plotH;
                    const y = chartDims.padTop + plotH - barH;
                    const isHovered = hoveredDayIdx === idx;

                    return (
                      <g key={d.dia}>
                        {isHovered && (
                          <rect
                            x={chartDims.padLeft + idx * slotW}
                            y={chartDims.padTop}
                            width={slotW}
                            height={plotH}
                            fill="#F3E8FF"
                            opacity={0.7}
                            rx={4}
                          />
                        )}
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={Math.max(barH, d.acessos > 0 ? 2 : 0)}
                          rx={3}
                          fill={isHovered ? '#6D28D9' : '#A78BFA'}
                          tabIndex={0}
                          aria-label={`${formatAdminDateBR(d.dia)}: ${d.acessos} acessos, ${d.usuarios_ativos} ativos, ${d.novos_usuarios} novos`}
                          onFocus={() => setHoveredDayIdx(idx)}
                          onMouseEnter={() => setHoveredDayIdx(idx)}
                          className="cursor-pointer outline-none"
                        />
                      </g>
                    );
                  })}

                  {/* Linha de usuários ativos por dia */}
                  {linePoints && (
                    <polyline
                      fill="none"
                      stroke="#059669"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={linePoints}
                    />
                  )}

                  {/* Pontos da linha */}
                  {dailySeries.map((d, idx) => {
                    const slotW = plotW / dailySeries.length;
                    const cx = chartDims.padLeft + idx * slotW + slotW / 2;
                    const cy = chartDims.padTop + plotH - (d.usuarios_ativos / maxY) * plotH;
                    const isHovered = hoveredDayIdx === idx;
                    return (
                      <circle
                        key={`pt-${d.dia}`}
                        cx={cx}
                        cy={cy}
                        r={isHovered ? 5 : 2.8}
                        fill={isHovered ? '#059669' : '#FFFFFF'}
                        stroke="#059669"
                        strokeWidth={2}
                      />
                    );
                  })}

                  {/* Rótulos espaçados do eixo X */}
                  {dailySeries.map((d, idx) => {
                    const step = Math.max(1, Math.floor(dailySeries.length / 6));
                    if (idx !== 0 && idx !== dailySeries.length - 1 && idx % step !== 0) {
                      return null;
                    }
                    const slotW = plotW / dailySeries.length;
                    const cx = chartDims.padLeft + idx * slotW + slotW / 2;
                    const label = formatAdminDateBR(d.dia).slice(0, 5);
                    return (
                      <text
                        key={`lbl-${d.dia}`}
                        x={cx}
                        y={chartDims.height - 10}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px] font-semibold"
                      >
                        {label}
                      </text>
                    );
                  })}
                </svg>
              </div>
            )}
          </section>

          {origens.length > 0 && (
            <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-extrabold text-slate-900">Cadastros por anúncio</h2>
              <ul className="mt-3 divide-y divide-[#E9E5F2]">
                {origens.map((o) => (
                  <li key={o.origem} className="flex flex-wrap justify-between gap-2 py-3 text-base">
                    <span className="font-bold text-slate-900">{o.origem}</span>
                    <span className="text-slate-700">
                      {o.cadastros} {o.cadastros === 1 ? 'cadastro' : 'cadastros'} · {o.com_lancamento} já
                      lançaram
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Tabela / Lista de usuários */}
          <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por e-mail..."
                  aria-label="Buscar usuário por e-mail"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {FILTER_OPTIONS.map((opt) => {
                  const active = filter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFilter(opt.id)}
                      aria-pressed={active}
                      className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-sm font-bold transition-colors ${
                        active
                          ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ordenação rápida no mobile */}
            <div className="mt-3 flex items-center gap-2 md:hidden">
              <label htmlFor="admin-mobile-sort" className="text-xs font-bold text-slate-600">
                Ordenar por:
              </label>
              <select
                id="admin-mobile-sort"
                value={`${sortField}:${sortDirection}`}
                onChange={(e) => {
                  const [f, d] = e.target.value.split(':') as [AdminSortField, SortDirection];
                  setSortField(f);
                  setSortDirection(d);
                }}
                className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800"
              >
                <option value="cadastrado_em:desc">Cadastro (mais recente)</option>
                <option value="cadastrado_em:asc">Cadastro (mais antigo)</option>
                <option value="ultimo_acesso:desc">Último acesso (recente)</option>
                <option value="total_acessos:desc">Mais acessos</option>
                <option value="acessos_30d:desc">Mais acessos (30d)</option>
                <option value="usos_ia_30d:desc">Mais usos de IA (30d)</option>
                <option value="email:asc">E-mail (A–Z)</option>
              </select>
            </div>

            {filteredUsers.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-[#E9E5F2] bg-[#FAF9FC] p-6 text-center">
                <p className="text-base font-bold text-slate-800">
                  Nenhum usuário encontrado neste filtro
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Ajuste a busca ou selecione &quot;Todos&quot; para ver a lista completa.
                </p>
              </div>
            ) : (
              <>
                {/* Tabela no desktop */}
                <div className="mt-4 hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E9E5F2] text-xs font-bold uppercase tracking-wide text-slate-500">
                        {TABLE_COLUMNS.map((col) => {
                          const isSorted = sortField === col.field;
                          return (
                            <th
                              key={col.field}
                              scope="col"
                              className={`py-3 pr-3 ${
                                col.align === 'right' ? 'text-right' : 'text-left'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleSort(col.field)}
                                className={`inline-flex items-center gap-1 hover:text-slate-900 ${
                                  isSorted ? 'text-[#6D28D9]' : ''
                                }`}
                              >
                                <span>{col.label}</span>
                                {isSorted ? (
                                  sortDirection === 'asc' ? (
                                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                                  )
                                ) : (
                                  <ArrowUpDown className="h-3.5 w-3.5 opacity-40" aria-hidden="true" />
                                )}
                              </button>
                            </th>
                          );
                        })}
                        <th scope="col" className="py-3 text-right">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9E5F2]">
                      {filteredUsers.map((u) => {
                        const relAccess = formatRelativeAccessPT(u.ultimo_acesso);
                        const fullAccessDate = formatAdminDateTimeBR(u.ultimo_acesso);
                        const userIsPro = u.plano === 'pro';

                        return (
                          <tr key={u.user_id} className="hover:bg-[#FAF9FC]">
                            <td className="py-3.5 pr-3 font-semibold text-slate-900">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="break-all">{u.email || '(sem e-mail)'}</span>
                                {!u.email_confirmado && (
                                  <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                                    não confirmado
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 pr-3 whitespace-nowrap">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  userIsPro
                                    ? 'bg-violet-100 text-[#5300B7]'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {userIsPro ? 'Pro' : 'Grátis'}
                              </span>
                            </td>
                            <td className="py-3.5 pr-3 whitespace-nowrap text-slate-700 font-mono-nums">
                              {u.pro_ate ? formatAdminDateBR(u.pro_ate) : '—'}
                            </td>
                            <td className="py-3.5 pr-3 whitespace-nowrap text-slate-700 font-mono-nums">
                              {formatAdminDateBR(u.cadastrado_em)}
                            </td>
                            <td className="py-3.5 pr-3 whitespace-nowrap text-slate-700">
                              <span
                                title={fullAccessDate}
                                className="cursor-help underline decoration-slate-300 decoration-dotted underline-offset-4"
                              >
                                {relAccess}
                              </span>
                            </td>
                            <td className="py-3.5 pr-3 text-right font-bold text-slate-900 font-mono-nums">
                              {u.total_acessos}
                            </td>
                            <td className="py-3.5 pr-3 text-right font-semibold text-slate-700 font-mono-nums">
                              {u.dias_ativos}
                            </td>
                            <td className="py-3.5 pr-3 text-right font-semibold text-slate-700 font-mono-nums">
                              {u.acessos_30d}
                            </td>
                            <td className="py-3.5 pr-3 text-right font-semibold text-[#6D28D9] font-mono-nums">
                              {u.usos_ia_30d}
                            </td>
                            <td className="py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!u.email}
                                  onClick={() => {
                                    setActionError('');
                                    setGrantMeses('12');
                                    setGrantObs('');
                                    setGrantTarget(u);
                                  }}
                                  className="min-h-[34px] rounded-xl bg-[#6D28D9] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#5300B7] disabled:opacity-40"
                                >
                                  Liberar Pro
                                </button>
                                {userIsPro && (
                                  <button
                                    type="button"
                                    disabled={!u.email}
                                    onClick={() => {
                                      setActionError('');
                                      setCancelTarget(u);
                                    }}
                                    className="min-h-[34px] rounded-xl border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-40"
                                  >
                                    Cancelar Pro
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Cartões no celular */}
                <ul className="mt-4 space-y-3 md:hidden">
                  {filteredUsers.map((u) => {
                    const relAccess = formatRelativeAccessPT(u.ultimo_acesso);
                    const fullAccessDate = formatAdminDateTimeBR(u.ultimo_acesso);
                    const userIsPro = u.plano === 'pro';

                    return (
                      <li
                        key={u.user_id}
                        className="rounded-2xl border border-[#E9E5F2] bg-[#FAF9FC] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="break-all text-sm font-extrabold text-slate-900">
                              {u.email || '(sem e-mail)'}
                            </p>
                            {!u.email_confirmado && (
                              <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                                não confirmado
                              </span>
                            )}
                          </div>
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              userIsPro
                                ? 'bg-violet-100 text-[#5300B7]'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {userIsPro ? 'Pro' : 'Grátis'}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs text-slate-600">
                          <div>
                            <span className="block text-slate-500">Pro até</span>
                            <strong className="text-slate-800 font-mono-nums">
                              {u.pro_ate ? formatAdminDateBR(u.pro_ate) : '—'}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-slate-500">Cadastro</span>
                            <strong className="text-slate-800 font-mono-nums">
                              {formatAdminDateBR(u.cadastrado_em)}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-slate-500">Último acesso</span>
                            <strong
                              title={fullAccessDate}
                              className="text-slate-800"
                            >
                              {relAccess}
                            </strong>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 gap-2 border-t border-[#E9E5F2] pt-2 text-center text-xs">
                          <div>
                            <span className="block text-[11px] text-slate-500">Acessos</span>
                            <strong className="text-sm font-extrabold text-slate-900 font-mono-nums">
                              {u.total_acessos}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[11px] text-slate-500">Dias ativos</span>
                            <strong className="text-sm font-extrabold text-slate-900 font-mono-nums">
                              {u.dias_ativos}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[11px] text-slate-500">Acessos 30d</span>
                            <strong className="text-sm font-extrabold text-slate-900 font-mono-nums">
                              {u.acessos_30d}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[11px] text-slate-500">IA 30d</span>
                            <strong className="text-sm font-extrabold text-[#6D28D9] font-mono-nums">
                              {u.usos_ia_30d}
                            </strong>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 border-t border-[#E9E5F2] pt-2.5">
                          <button
                            type="button"
                            disabled={!u.email}
                            onClick={() => {
                              setActionError('');
                              setGrantMeses('12');
                              setGrantObs('');
                              setGrantTarget(u);
                            }}
                            className="min-h-[40px] flex-1 rounded-xl bg-[#6D28D9] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#5300B7] disabled:opacity-40"
                          >
                            Liberar Pro
                          </button>
                          {userIsPro && (
                            <button
                              type="button"
                              disabled={!u.email}
                              onClick={() => {
                                setActionError('');
                                setCancelTarget(u);
                              }}
                              className="min-h-[40px] rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-40"
                            >
                              Cancelar Pro
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </>
      )}

      {/* Modal Liberar Pro */}
      {grantTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="grant-pro-title"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-[#E9E5F2] bg-white p-6 shadow-xl sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-[#6D28D9]">
                  <Crown className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="grant-pro-title" className="text-lg font-extrabold text-slate-900">
                    Liberar plano Pro
                  </h2>
                  <p className="break-all text-xs font-semibold text-slate-600">
                    {grantTarget.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGrantTarget(null)}
                aria-label="Fechar"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {actionError && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-800"
              >
                {actionError}
              </p>
            )}

            <form onSubmit={handleConfirmGrantPro} className="mt-4 space-y-4">
              <div>
                <label htmlFor="grant-meses" className="block text-sm font-bold text-slate-800">
                  Duração (meses)
                </label>
                <input
                  id="grant-meses"
                  type="number"
                  min={1}
                  max={120}
                  value={grantMeses}
                  onChange={(e) => setGrantMeses(e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 px-3.5 text-base font-bold text-slate-900 font-mono-nums"
                />
              </div>

              <div>
                <label htmlFor="grant-obs" className="block text-sm font-bold text-slate-800">
                  Observação (opcional)
                </label>
                <input
                  id="grant-obs"
                  type="text"
                  value={grantObs}
                  onChange={(e) => setGrantObs(e.target.value)}
                  placeholder="Ex.: Pagamento via WhatsApp"
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-bold text-white hover:bg-[#5300B7] disabled:opacity-60"
                >
                  {actionBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>Confirmar liberação</span>
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => setGrantTarget(null)}
                  className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cancelar Pro */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-pro-title"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-[#E9E5F2] bg-white p-6 shadow-xl sm:rounded-3xl">
            <h2 id="cancel-pro-title" className="text-lg font-extrabold text-slate-900">
              Cancelar plano Pro
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Tem certeza que deseja encerrar o Pro de{' '}
              <strong className="break-all text-slate-900">{cancelTarget.email}</strong>? Os dados
              da conta continuam preservados no plano Grátis.
            </p>

            {actionError && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-800"
              >
                {actionError}
              </p>
            )}

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleConfirmCancelPro()}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {actionBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Sim, cancelar Pro</span>
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setCancelTarget(null)}
                className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Voltar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
