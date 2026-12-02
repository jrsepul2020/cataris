import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronRight, Plus, Search, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Card, PageBody, PageHeader } from '../components/PageHeader'
import { MedalChip, ScoreValue, StatusChip } from '../components/Chips'
import {
  formatDate,
  useSampleRows,
  wineName,
  type SampleRow,
  type SampleStatus,
} from '../lib/useSampleRows'

type SortKey = 'code' | 'name' | 'winery' | 'category' | 'status' | 'total' | 'tasted' | 'created'
type Dir = 'asc' | 'desc'

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'code', label: 'Código' },
  { key: 'name', label: 'Nombre' },
  { key: 'winery', label: 'Bodega' },
  { key: 'category', label: 'Categoría' },
  { key: 'status', label: 'Estado' },
  { key: 'total', label: 'Puntuación' },
  { key: 'tasted', label: 'Fecha de cata' },
  { key: 'created', label: 'Fecha de registro' },
]

/** Orden por defecto al elegir cada campo */
const DEFAULT_DIR: Record<SortKey, Dir> = {
  code: 'asc',
  name: 'asc',
  winery: 'asc',
  category: 'asc',
  status: 'asc',
  total: 'desc',
  tasted: 'desc',
  created: 'desc',
}

const STATUS_RANK: Record<SampleStatus, number> = { progress: 0, todo: 1, done: 2 }

const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' })

function compare(a: SampleRow, b: SampleRow, key: SortKey): number {
  switch (key) {
    case 'code':
      return collator.compare(a.sample.code ?? '', b.sample.code ?? '')
    case 'name':
      return collator.compare(wineName(a.sample), wineName(b.sample))
    case 'winery':
      return collator.compare(a.sample.winery ?? '', b.sample.winery ?? '')
    case 'category':
      return collator.compare(a.sample.category ?? '', b.sample.category ?? '')
    case 'status':
      return STATUS_RANK[a.status] - STATUS_RANK[b.status]
    case 'total':
      return a.total - b.total
    case 'tasted':
      return (a.tastedAt ?? '').localeCompare(b.tastedAt ?? '')
    case 'created':
      return (a.sample.created_at ?? '').localeCompare(b.sample.created_at ?? '')
  }
}

type StatusFilter = 'all' | SampleStatus

const FILTER_LABEL: Record<StatusFilter, string> = {
  all: 'Todas',
  progress: 'En curso',
  todo: 'Sin empezar',
  done: 'Completadas',
}

export function Muestras() {
  const { settings, deleteSample } = useApp()
  const { showCode } = settings
  const rows = useSampleRows()
  const [searchParams] = useSearchParams()
  const [sortKey, setSortKey] = useState<SortKey>(showCode ? 'code' : 'name')
  const [dir, setDir] = useState<Dir>('asc')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>(() => {
    const p = searchParams.get('estado')
    return p === 'done' || p === 'progress' || p === 'todo' ? p : 'all'
  })
  const sorts = SORTS.filter((s) => showCode || s.key !== 'code')

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = rows.filter((r) => {
      if (status !== 'all' && r.status !== status) return false
      if (!q) return true
      const s = r.sample
      return [showCode && s.code, s.name, s.winery, s.category, s.variety, s.vintage]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
    const sign = dir === 'asc' ? 1 : -1
    return filtered.sort((a, b) => sign * compare(a, b, sortKey) || compare(a, b, 'name'))
  }, [rows, query, status, sortKey, dir, showCode])

  function sortBy(key: SortKey) {
    if (key === sortKey) setDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(key)
      setDir(DEFAULT_DIR[key])
    }
  }

  const counts = {
    all: rows.length,
    done: rows.filter((r) => r.status === 'done').length,
    progress: rows.filter((r) => r.status === 'progress').length,
    todo: rows.filter((r) => r.status === 'todo').length,
  }

  return (
    <div className="min-h-full bg-[#f4f3ef]">
      <PageHeader
        eyebrow="Listado"
        title="Muestras"
        subtitle={`${rows.length} registradas · ${counts.done} completadas`}
        actions={
          <Link
            to="/registrar"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-sm font-bold text-brand shadow-lg shadow-black/15 hover:bg-brand-soft transition"
          >
            <Plus className="size-4" />
            <span className="hidden sm:inline">Registrar muestra</span>
            <span className="sm:hidden">Nueva</span>
          </Link>
        }
      />

      <PageBody>
        {/* Barra de herramientas */}
        <Card bodyClassName="p-3 sm:p-4 flex flex-col md:flex-row gap-3 md:items-center">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={showCode ? 'Buscar por código, vino, bodega…' : 'Buscar por vino, bodega, categoría…'}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 pl-9 pr-3 py-2.5 text-base sm:text-sm outline-none focus:border-brand-focus focus:bg-white"
            />
          </label>

          <div className="flex gap-2">
            <select
              value={sortKey}
              onChange={(e) => {
                const k = e.target.value as SortKey
                setSortKey(k)
                setDir(DEFAULT_DIR[k])
              }}
              className="flex-1 md:flex-none rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-semibold text-stone-700"
              aria-label="Ordenar por"
            >
              {sorts.map((s) => (
                <option key={s.key} value={s.key}>
                  Ordenar: {s.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
              aria-label={dir === 'asc' ? 'Orden ascendente' : 'Orden descendente'}
            >
              {dir === 'asc' ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
              <span className="hidden sm:inline">{dir === 'asc' ? 'Asc' : 'Desc'}</span>
            </button>
          </div>
        </Card>

        <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1">
          {(['all', 'progress', 'todo', 'done'] as StatusFilter[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                status === s
                  ? 'bg-brand text-white shadow-sm'
                  : 'bg-white text-stone-600 border border-stone-200 hover:border-stone-300'
              }`}
            >
              {FILTER_LABEL[s]}
              <span className={`ml-1.5 tabular-nums ${status === s ? 'text-white/70' : 'text-stone-400'}`}>
                {counts[s]}
              </span>
            </button>
          ))}
        </div>

        <Card className="overflow-hidden">
          {visible.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-stone-500">
              No hay muestras que coincidan.
            </p>
          ) : (
            <>
              {/* Móvil: tarjetas compactas */}
              <div className="sm:hidden flex items-center gap-3 bg-brand px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white">
                <span className="flex-1">Vino</span>
                <span>Estado · Puntos</span>
                <span className="w-9" aria-hidden />
              </div>
              <ul className="sm:hidden divide-y divide-stone-100">
                {visible.map((r) => (
                  <li key={r.sample.id} className="flex items-center pr-2 hover:bg-[#faf9f6]">
                    <Link
                      to={`/ficha?muestra=${r.sample.id}`}
                      className="flex-1 min-w-0 flex items-center gap-3 pl-4 pr-1 py-3"
                    >
                      {showCode && (
                        <span className="grid h-9 min-w-11 px-1.5 place-items-center rounded-lg bg-[#f4f3ef] text-xs font-bold text-stone-500 tabular-nums">
                          {r.sample.code || '—'}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-stone-900 truncate">{wineName(r.sample)}</p>
                        <p className="text-xs text-stone-500 truncate">
                          {r.sample.winery || 'Bodega sin indicar'}
                        </p>
                      </div>
                      <StatusChip
                        status={r.status}
                        done={r.done}
                        totalCriteria={r.totalCriteria}
                        compact
                      />
                      <ScoreValue total={r.total} className="w-8 text-right text-lg" />
                    </Link>
                    <DeleteButton name={wineName(r.sample)} onDelete={() => void deleteSample(r.sample.id)} />
                  </li>
                ))}
              </ul>

              {/* Tablet en adelante: tabla con más columnas según el ancho */}
              <div className="hidden sm:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] font-extrabold uppercase tracking-[0.1em] text-white/80 bg-brand">
                      {showCode && (
                        <Th k="code" label="Código" {...{ sortKey, dir, sortBy }} className="pl-5 w-24" />
                      )}
                      <Th k="name" label="Vino" {...{ sortKey, dir, sortBy }} className={showCode ? '' : 'pl-5'} />
                      <Th k="winery" label="Bodega" {...{ sortKey, dir, sortBy }} className="hidden xl:table-cell" />
                      <Th k="category" label="Categoría" {...{ sortKey, dir, sortBy }} className="hidden md:table-cell" />
                      <th className="hidden xl:table-cell px-3 py-3">Añada</th>
                      <Th k="status" label="Estado" {...{ sortKey, dir, sortBy }} />
                      {settings.showMedal && (
                        <th className="hidden lg:table-cell px-3 py-3">Medalla</th>
                      )}
                      <Th k="tasted" label="Cata" {...{ sortKey, dir, sortBy }} className="hidden lg:table-cell" />
                      <Th k="created" label="Registro" {...{ sortKey, dir, sortBy }} className="hidden 2xl:table-cell" />
                      <Th k="total" label="Puntos" {...{ sortKey, dir, sortBy }} className="text-right" />
                      <th className="w-24 pr-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {visible.map((r) => (
                      <tr key={r.sample.id} className="group hover:bg-[#faf9f6]">
                        {showCode && (
                          <td className="pl-5 pr-3 py-3 font-bold text-stone-500 tabular-nums">
                            {r.sample.code || '—'}
                          </td>
                        )}
                        <td className={`py-3 pr-3 ${showCode ? 'pl-3' : 'pl-5'}`}>
                          <p className="font-bold text-stone-900">{wineName(r.sample)}</p>
                          <p className="xl:hidden text-xs text-stone-500">
                            {r.sample.winery || 'Bodega sin indicar'}
                          </p>
                        </td>
                        <td className="hidden xl:table-cell px-3 py-3 text-stone-600">
                          {r.sample.winery || '—'}
                        </td>
                        <td className="hidden md:table-cell px-3 py-3 text-stone-600">
                          {r.sample.category || '—'}
                        </td>
                        <td className="hidden xl:table-cell px-3 py-3 text-stone-600 tabular-nums">
                          {r.sample.vintage || '—'}
                        </td>
                        <td className="px-3 py-3">
                          <StatusChip
                            status={r.status}
                            done={r.done}
                            totalCriteria={r.totalCriteria}
                          />
                        </td>
                        {settings.showMedal && (
                          <td className="hidden lg:table-cell px-3 py-3">
                            <MedalChip medal={r.medal} />
                          </td>
                        )}
                        <td className="hidden lg:table-cell px-3 py-3 text-stone-600 whitespace-nowrap">
                          {formatDate(r.tastedAt)}
                        </td>
                        <td className="hidden 2xl:table-cell px-3 py-3 text-stone-600 whitespace-nowrap">
                          {formatDate(r.sample.created_at)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <ScoreValue total={r.total} className="text-xl" />
                        </td>
                        <td className="pr-4">
                          <div className="flex items-center justify-end gap-1">
                            <DeleteButton name={wineName(r.sample)} onDelete={() => void deleteSample(r.sample.id)} />
                            <Link
                              to={`/ficha?muestra=${r.sample.id}`}
                              aria-label="Abrir ficha"
                              title="Abrir ficha"
                              className="grid size-9 place-items-center rounded-xl text-stone-400 group-hover:text-stone-700 hover:bg-stone-100"
                            >
                              <ChevronRight className="size-4" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      </PageBody>
    </div>
  )
}

function DeleteButton({ name, onDelete }: { name: string; onDelete: () => void }) {
  return (
    <button
      type="button"
      onClick={() => {
        if (window.confirm(`¿Eliminar «${name}»? Se borrarán también sus puntuaciones.`)) onDelete()
      }}
      className="grid size-9 shrink-0 place-items-center rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50"
      aria-label={`Eliminar ${name}`}
      title="Eliminar muestra"
    >
      <Trash2 className="size-4" />
    </button>
  )
}

function Th({
  k,
  label,
  sortKey,
  dir,
  sortBy,
  className = '',
}: {
  k: SortKey
  label: string
  sortKey: SortKey
  dir: Dir
  sortBy: (k: SortKey) => void
  className?: string
}) {
  const active = k === sortKey
  return (
    <th className={`px-3 py-3 ${className}`} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => sortBy(k)}
        className={`inline-flex items-center gap-1 uppercase tracking-[0.1em] hover:text-white ${
          active ? 'text-white underline decoration-[#ffd98a] decoration-2 underline-offset-4' : ''
        }`}
      >
        {label}
        {active &&
          (dir === 'asc' ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />)}
      </button>
    </th>
  )
}
