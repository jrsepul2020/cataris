import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronRight, StickyNote } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Card, PageBody, PageHeader } from '../components/PageHeader'
import { MedalChip, ScoreValue, StatusChip } from '../components/Chips'
import {
  codeLabel,
  formatDateTime,
  useSampleRows,
  wineName,
  type SampleRow,
} from '../lib/useSampleRows'

type Filter = 'all' | 'done' | 'progress'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'done', label: 'Completadas' },
  { id: 'progress', label: 'En curso' },
]

export function Catas() {
  const { settings } = useApp()
  const rows = useSampleRows()
  const [searchParams] = useSearchParams()
  const [filter, setFilter] = useState<Filter>(() => {
    const p = searchParams.get('estado')
    return p === 'done' || p === 'progress' ? p : 'all'
  })

  const tasted = useMemo(
    () =>
      rows
        .filter((r) => r.status !== 'todo')
        .sort((a, b) => (b.tastedAt ?? '').localeCompare(a.tastedAt ?? '')),
    [rows],
  )
  const visible = tasted.filter((r) => filter === 'all' || r.status === filter)
  const completed = tasted.filter((r) => r.status === 'done')
  const avg = completed.length
    ? (completed.reduce((s, r) => s + r.total, 0) / completed.length).toLocaleString('es-ES', {
        maximumFractionDigits: 1,
      })
    : '—'
  const best = completed.length ? Math.max(...completed.map((r) => r.total)) : '—'
  const worst = completed.length ? Math.min(...completed.map((r) => r.total)) : '—'

  return (
    <div className="min-h-full bg-[#f4f3ef]">
      <PageHeader
        eyebrow="Historial"
        title="Catas"
        subtitle="Fichas puntuadas, resultados y notas de cata."
      />
      <PageBody>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat label="Catas" value={tasted.length} />
          <Stat label="Completadas" value={completed.length} />
          <Stat label="Media" value={avg} accent />
          <Stat label="Máx · Mín" value={`${best} · ${worst}`} />
        </div>

        <Card
          title={`${visible.length} ${visible.length === 1 ? 'cata' : 'catas'}`}
          action={
            <div className="flex gap-1 rounded-xl bg-stone-100 p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-lg px-2.5 sm:px-3 py-1 text-xs font-bold transition ${
                    filter === f.id ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          }
        >
          {visible.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-stone-500">
              No hay catas en esta vista.
            </p>
          ) : (
            <>
              {/* Móvil / tablet: tarjetas */}
              <ul className="lg:hidden divide-y divide-stone-100">
                {visible.map((r) => (
                  <li key={r.sample.id}>
                    <CataCard row={r} showMedal={settings.showMedal} />
                  </li>
                ))}
              </ul>

              {/* Escritorio: tabla */}
              <table className="hidden lg:table w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] font-extrabold uppercase tracking-[0.1em] text-stone-400">
                    <th className="px-5 py-3">Vino</th>
                    <th className="px-3 py-3">Categoría</th>
                    <th className="px-3 py-3">Fecha</th>
                    <th className="px-3 py-3">Estado</th>
                    {settings.showMedal && <th className="px-3 py-3">Medalla</th>}
                    <th className="hidden xl:table-cell px-3 py-3">Notas</th>
                    <th className="px-3 py-3 text-right">Puntos</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {visible.map((r) => (
                    <tr key={r.sample.id} className="group hover:bg-[#faf9f6]">
                      <td className="px-5 py-3.5">
                        <Link to={`/ficha?muestra=${r.sample.id}`} className="block">
                          <p className="font-bold text-stone-900">{wineName(r.sample)}</p>
                          <p className="text-xs text-stone-500">
                            {[r.sample.winery || 'Bodega sin indicar', codeLabel(r.sample, settings.showCode)]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </Link>
                      </td>
                      <td className="px-3 py-3.5 text-stone-600">{r.sample.category || '—'}</td>
                      <td className="px-3 py-3.5 text-stone-600 whitespace-nowrap">
                        {formatDateTime(r.tastedAt)}
                      </td>
                      <td className="px-3 py-3.5">
                        <StatusChip
                          status={r.status}
                          done={r.done}
                          totalCriteria={r.totalCriteria}
                        />
                      </td>
                      {settings.showMedal && (
                        <td className="px-3 py-3.5">
                          <MedalChip medal={r.medal} />
                        </td>
                      )}
                      <td className="hidden xl:table-cell px-3 py-3.5 max-w-[16rem]">
                        <p className="truncate text-stone-500">{r.notes || '—'}</p>
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <ScoreValue total={r.total} className="text-xl" />
                      </td>
                      <td className="pr-4">
                        <Link
                          to={`/ficha?muestra=${r.sample.id}`}
                          aria-label="Abrir ficha"
                          className="grid size-8 place-items-center rounded-lg text-stone-300 group-hover:text-stone-600 group-hover:bg-stone-100"
                        >
                          <ChevronRight className="size-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </Card>
      </PageBody>
    </div>
  )
}

function CataCard({ row: r, showMedal }: { row: SampleRow; showMedal: boolean }) {
  return (
    <Link
      to={`/ficha?muestra=${r.sample.id}`}
      className="flex gap-3 px-4 py-3.5 hover:bg-[#faf9f6] transition-colors"
    >
      <div className="min-w-0 flex-1">
        <p className="font-bold text-stone-900 truncate">{wineName(r.sample)}</p>
        <p className="text-xs text-stone-500 truncate">
          {[r.sample.winery, r.sample.category].filter(Boolean).join(' · ') || 'Bodega sin indicar'}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {r.status === 'done' && showMedal ? (
            <MedalChip medal={r.medal} />
          ) : (
            <StatusChip status={r.status} done={r.done} totalCriteria={r.totalCriteria} />
          )}
          <span className="text-[11px] text-stone-400">{formatDateTime(r.tastedAt)}</span>
        </div>
        {r.notes && (
          <p className="mt-2 flex gap-1.5 text-xs text-stone-500">
            <StickyNote className="size-3.5 shrink-0 mt-px text-[#c08a2e]" />
            <span className="line-clamp-2">{r.notes}</span>
          </p>
        )}
      </div>
      <div className="shrink-0 text-right">
        <ScoreValue total={r.total} className="text-2xl leading-none" />
        <p className="mt-1 text-[10px] font-semibold text-stone-400 tabular-nums">
          {r.done}/{r.totalCriteria}
        </p>
      </div>
    </Link>
  )
}

function Stat({ label, value, accent }: { label: string; value: number | string; accent?: boolean }) {
  return (
    <div className="rounded-2xl bg-white border border-stone-200/70 px-4 py-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_30px_-18px_rgb(26_67_46/0.25)]">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-stone-500">{label}</p>
      <p
        className={`mt-1 text-2xl sm:text-3xl font-black tabular-nums ${
          accent ? 'text-[#b33a2e]' : 'text-stone-900'
        }`}
      >
        {value}
      </p>
    </div>
  )
}
