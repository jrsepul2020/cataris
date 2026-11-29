import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Database } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { isSupabaseConfigured } from '../lib/supabase'
import { DEFAULT_THRESHOLDS, OFFICIAL_THRESHOLDS } from '../data/criteria'
import type { MedalThresholds } from '../types'

export function Configuracion() {
  const { settings, updateSettings, demoMode } = useApp()
  const [showMedal, setShowMedal] = useState(settings.showMedal)
  const [thresholds, setThresholds] = useState<MedalThresholds>(
    settings.medalThresholds,
  )
  const [saved, setSaved] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    await updateSettings({
      showMedal,
      medalThresholds: thresholds,
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="flex flex-col min-h-full">
      <header className="bg-[#1a432e] text-white px-4 sm:px-6 pt-4 pb-8">
        <div className="flex items-center gap-2 max-w-3xl mx-auto">
          <Link
            to="/"
            className="size-10 grid place-items-center rounded-xl hover:bg-white/10"
            aria-label="Volver"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-emerald-200/70">
              CATARIS
            </p>
            <h1 className="text-xl font-extrabold">Configuración</h1>
          </div>
        </div>
      </header>

      <div className="px-4 sm:px-6 -mt-4 pb-8 max-w-3xl mx-auto w-full space-y-5">
        <div
          className={`rounded-2xl border p-4 flex items-start gap-3 ${
            isSupabaseConfigured
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <Database className="size-5 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">
              {isSupabaseConfigured
                ? 'Supabase conectado'
                : 'Guardado local (listo para Supabase)'}
            </p>
            <p className="mt-0.5 opacity-80 leading-relaxed">
              {isSupabaseConfigured
                ? 'Muestras, puntuaciones y notas se sincronizan con tu proyecto.'
                : 'Para grabar en la nube: crea un proyecto Supabase, ejecuta supabase/schema.sql y añade VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY en un archivo .env'}
            </p>
          </div>
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-3xl bg-white border border-stone-200/70 shadow-sm p-5 sm:p-6 space-y-6"
        >
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider">
              Medallas
            </h2>
            <label className="flex items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-stone-50/80 px-4 py-3.5 cursor-pointer">
              <div>
                <p className="font-semibold text-stone-900">Mostrar medalla</p>
                <p className="text-xs text-stone-500 mt-0.5">
                  Si se desactiva, la ficha oculta el icono y el texto de medalla.
                </p>
              </div>
              <input
                type="checkbox"
                checked={showMedal}
                onChange={(e) => setShowMedal(e.target.checked)}
                className="size-5 accent-[#1a432e] rounded"
              />
            </label>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider">
              Rangos de medalla oficiales
            </h2>
            <p className="text-xs text-stone-500">
              Puntuación mínima (sobre 100) para cada distinción. Puedes cargar el
              baremo oficial OIV o ajustar a tu concurso.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-lg bg-[#1a432e]/10 text-[#1a432e] px-3 py-1.5 text-xs font-bold"
                onClick={() => setThresholds({ ...OFFICIAL_THRESHOLDS })}
              >
                Cargar baremo oficial
              </button>
              <button
                type="button"
                className="rounded-lg bg-stone-100 text-stone-600 px-3 py-1.5 text-xs font-semibold"
                onClick={() => setThresholds({ ...DEFAULT_THRESHOLDS })}
              >
                Restaurar por defecto
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  ['gran_oro', 'Gran oro'],
                  ['oro', 'Oro'],
                  ['plata', 'Plata'],
                  ['bronce', 'Bronce'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block space-y-1.5">
                  <span className="label">{label} ≥</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="field"
                    value={thresholds[key]}
                    onChange={(e) =>
                      setThresholds((t) => ({
                        ...t,
                        [key]: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </label>
              ))}
            </div>
            <p className="text-[11px] text-stone-400">
              Oficial OIV habitual: Gran oro 92 · Oro 85 · Plata 80 · Bronce 75
            </p>
          </section>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#1a432e] text-white px-5 py-3 text-sm font-bold hover:brightness-110"
            >
              Guardar cambios
            </button>
            {saved && (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">
                <Check className="size-4" /> Guardado
              </span>
            )}
          </div>
        </form>

        {demoMode && (
          <p className="text-center text-xs text-stone-400">
            Sin Supabase, puntuaciones y notas permanecen en este navegador.
          </p>
        )}
      </div>
    </div>
  )
}
