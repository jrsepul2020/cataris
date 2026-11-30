import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Database, ImageUp, RotateCcw, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { isSupabaseConfigured } from '../lib/supabase'
import { OFFICIAL_THRESHOLDS } from '../data/criteria'
import { THEMES, applyTheme, type ThemeId } from '../data/themes'
import { localStore } from '../lib/storage'
import { AppLogo, resizeLogo } from '../components/AppLogo'
import { proApi } from '../lib/proTasting'
import { appVersionLine } from '../lib/version'
import type { MedalThresholds } from '../types'

export function Configuracion() {
  const { settings, updateSettings, demoMode } = useApp()
  const [showMedal, setShowMedal] = useState(settings.showMedal)
  const [showCode, setShowCode] = useState(settings.showCode)
  const [thresholds, setThresholds] = useState<MedalThresholds>(
    settings.medalThresholds,
  )
  const [theme, setTheme] = useState<ThemeId>(settings.theme)
  const [appName, setAppName] = useState(settings.appName)
  const [appSubtitle, setAppSubtitle] = useState(settings.appSubtitle)
  const [logo, setLogo] = useState<string | null>(settings.logo)
  const [logoError, setLogoError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const [saved, setSaved] = useState(false)
  const [pinOld, setPinOld] = useState('')
  const [pinNew, setPinNew] = useState('')
  const [pinMsg, setPinMsg] = useState('')
  const [pinBusy, setPinBusy] = useState(false)

  // Vista previa del color al elegirlo; al salir sin guardar vuelve el guardado
  useEffect(() => applyTheme(theme), [theme])
  useEffect(() => () => applyTheme(localStore.getSettings().theme), [])

  async function onLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setLogoError('')
    if (!file.type.startsWith('image/')) {
      setLogoError('El archivo debe ser una imagen (PNG, JPG, SVG…).')
      return
    }
    try {
      setLogo(await resizeLogo(file))
    } catch {
      setLogoError('No se pudo leer la imagen.')
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    await updateSettings({
      showMedal,
      showCode,
      medalThresholds: thresholds,
      theme,
      appName: appName.trim() || 'CATARIS',
      appSubtitle: appSubtitle.trim(),
      logo,
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="flex flex-col min-h-full">
      <header className="bg-brand text-white px-4 sm:px-6 pt-4 pb-8">
        <div className="flex items-center gap-2 max-w-3xl mx-auto">
          <Link
            to="/"
            className="size-10 grid place-items-center rounded-xl hover:bg-white/10"
            aria-label="Volver"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-brand-accent">
              {settings.appName}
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
          <section className="space-y-4">
            <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider">
              Apariencia
            </h2>

            <div className="space-y-2">
              <span className="label">Color corporativo</span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(Object.keys(THEMES) as ThemeId[]).map((id) => {
                  const t = THEMES[id]
                  const active = theme === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTheme(id)}
                      aria-pressed={active}
                      className={`flex items-center gap-2.5 rounded-xl border-2 p-2 pr-3 text-left transition ${
                        active ? 'border-brand bg-brand-soft' : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <span
                        className="grid size-9 shrink-0 place-items-center rounded-lg text-white shadow-sm"
                        style={{ background: `linear-gradient(135deg, ${t.light}, ${t.dark})` }}
                      >
                        {active && <Check className="size-4" strokeWidth={3} />}
                      </span>
                      <span className="text-sm font-bold text-stone-800 leading-tight">{t.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="label">Nombre de la aplicación</span>
                <input
                  className="field"
                  value={appName}
                  maxLength={24}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="CATARIS"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="label">Subtítulo</span>
                <input
                  className="field"
                  value={appSubtitle}
                  maxLength={32}
                  onChange={(e) => setAppSubtitle(e.target.value)}
                  placeholder="Cata profesional"
                />
              </label>
            </div>

            <div className="space-y-2">
              <span className="label">Logo</span>
              <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-stone-200 bg-stone-50/80 p-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <AppLogo logo={logo} className="size-12" />
                  <div className="min-w-0">
                    <p className="text-lg font-black tracking-tight text-brand leading-none truncate">
                      {appName.trim() || 'CATARIS'}
                    </p>
                    {appSubtitle.trim() && (
                      <p className="mt-1 text-[10px] font-semibold tracking-[0.18em] uppercase text-stone-400 truncate">
                        {appSubtitle}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onLogo} />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-bold text-stone-700 hover:bg-stone-50"
                  >
                    <ImageUp className="size-4" />
                    {logo ? 'Cambiar' : 'Subir logo'}
                  </button>
                  {logo && (
                    <button
                      type="button"
                      onClick={() => setLogo(null)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-bold text-stone-500 hover:text-rose-600 hover:bg-rose-50"
                      aria-label="Quitar logo"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-stone-400">
                Mejor una imagen cuadrada con fondo transparente. Se reduce automáticamente.
              </p>
              {logoError && <p className="text-sm font-semibold text-rose-600">{logoError}</p>}
            </div>

            <button
              type="button"
              onClick={() => {
                setTheme('verde')
                setAppName('CATARIS')
                setAppSubtitle('Cata profesional')
                setLogo(null)
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-stone-800"
            >
              <RotateCcw className="size-3.5" /> Restaurar apariencia original
            </button>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider">
              CATARIS PRO · PIN
            </h2>
            <p className="text-xs text-stone-500">
              PIN de 4 dígitos para crear catas privadas. Por defecto: 2468.
            </p>
            <div className="grid grid-cols-2 gap-3 max-w-sm">
              <label className="block space-y-1.5">
                <span className="label">PIN actual</span>
                <input
                  className="field text-center tracking-[0.3em] font-bold tabular-nums"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinOld}
                  onChange={(e) => setPinOld(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  autoComplete="off"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="label">PIN nuevo</span>
                <input
                  className="field text-center tracking-[0.3em] font-bold tabular-nums"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinNew}
                  onChange={(e) => setPinNew(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  autoComplete="off"
                />
              </label>
            </div>
            <button
              type="button"
              disabled={pinBusy || pinOld.length !== 4 || pinNew.length !== 4}
              onClick={() => {
                void (async () => {
                  setPinBusy(true)
                  setPinMsg('')
                  try {
                    await proApi.setAdminPin(pinOld, pinNew)
                    setPinMsg('PIN actualizado')
                    setPinOld('')
                    setPinNew('')
                  } catch (e) {
                    const msg = e instanceof Error ? e.message : 'Error'
                    setPinMsg(msg === 'PIN_INVALID' ? 'PIN actual incorrecto' : msg)
                  } finally {
                    setPinBusy(false)
                  }
                })()
              }}
              className="rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
            >
              {pinBusy ? 'Guardando…' : 'Cambiar PIN'}
            </button>
            {pinMsg && (
              <p className={`text-sm font-semibold ${pinMsg.includes('actualizado') ? 'text-emerald-700' : 'text-rose-600'}`}>
                {pinMsg}
              </p>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider">
              Muestras
            </h2>
            <label className="flex items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-stone-50/80 px-4 py-3.5 cursor-pointer">
              <div>
                <p className="font-semibold text-stone-900">Mostrar código de muestra</p>
                <p className="text-xs text-stone-500 mt-0.5">
                  El código es opcional. Si se desactiva, no aparece en el registro, la ficha
                  ni los listados.
                </p>
              </div>
              <input
                type="checkbox"
                checked={showCode}
                onChange={(e) => setShowCode(e.target.checked)}
                className="size-5 accent-brand rounded"
              />
            </label>
          </section>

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
                className="size-5 accent-brand rounded"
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
                className="rounded-lg bg-brand/10 text-brand px-3 py-1.5 text-xs font-bold"
                onClick={() => setThresholds({ ...OFFICIAL_THRESHOLDS })}
              >
                Restaurar baremo oficial OIV
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  ['gran_oro', 'Gran oro'],
                  ['oro', 'Oro'],
                  ['plata', 'Plata'],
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
              Norma OIV para concursos: Gran oro ≥92 · Oro ≥85 · Plata ≥82. No existe bronce;
              por debajo de 82 no hay medalla.
            </p>
          </section>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-brand text-white px-5 py-3 text-sm font-bold hover:brightness-110"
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
        <p className="text-center text-[11px] text-stone-400 tabular-nums">{appVersionLine()}</p>
      </div>
    </div>
  )
}
