import { useState, type FormEvent } from 'react'
import { Shield } from 'lucide-react'
import { unlockApp } from '../lib/appUnlock'
import { proApi } from '../lib/proTasting'
import { isSupabaseConfigured } from '../lib/supabase'
import { appVersionLine } from '../lib/version'

export function AppUnlock({ onUnlocked }: { onUnlocked: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!/^\d{4}$/.test(pin)) {
      setError('Introduce el PIN de 4 dígitos.')
      return
    }
    if (!isSupabaseConfigured) {
      setError('Supabase no está configurado.')
      return
    }
    setBusy(true)
    try {
      await proApi.verifyPin(pin)
      unlockApp()
      onUnlocked()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error'
      if (msg === 'PIN_INVALID' || msg === 'PIN_REQUIRED') setError('PIN incorrecto.')
      else if (/pro_verify_pin|schema cache|Could not find/i.test(msg)) {
        setError('Falta ejecutar migration_pro_app_gate.sql en Supabase.')
      } else setError(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh grid place-items-center bg-[#f4f3ef] p-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-3xl bg-white border border-stone-200/80 shadow-lg p-8 space-y-5"
      >
        <div className="text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand text-white shadow-md">
            <Shield className="size-7" />
          </span>
          <p className="mt-4 text-[11px] font-bold tracking-[0.2em] uppercase text-stone-400">
            CATARIS
          </p>
          <h1 className="mt-1 text-2xl font-black text-stone-900">Área de organización</h1>
          <p className="mt-2 text-sm text-stone-500 leading-relaxed">
            Esta zona es solo para quien organiza la cata. Si te han enviado un enlace
            de catador, ábrelo desde WhatsApp; no necesitas este PIN.
          </p>
        </div>

        <label className="block space-y-1.5">
          <span className="label text-center block">PIN de acceso</span>
          <input
            className="field text-center text-2xl font-black tracking-[0.4em] tabular-nums"
            inputMode="numeric"
            pattern="\d{4}"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            autoComplete="one-time-code"
            autoFocus
            required
          />
        </label>

        {error && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2 text-sm font-semibold text-center">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || pin.length !== 4}
          className="w-full rounded-xl bg-brand text-white py-3.5 text-sm font-extrabold hover:brightness-110 disabled:opacity-50"
        >
          {busy ? 'Comprobando…' : 'Entrar'}
        </button>

        <p className="text-center text-[11px] text-stone-400 tabular-nums">
          {appVersionLine()}
        </p>
      </form>
    </div>
  )
}
