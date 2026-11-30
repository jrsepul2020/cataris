import type { Profile, Sample, ScoreRecord, AppSettings } from '../types'
import { DEFAULT_THRESHOLDS } from '../data/criteria'
import { THEMES } from '../data/themes'

const KEYS = {
  profile: 'cataris_v2_profile',
  samples: 'cataris_v2_samples',
  scores: 'cataris_v2_scores',
  settings: 'cataris_v2_settings',
} as const

function uid(): string {
  return crypto.randomUUID()
}

export function defaultProfile(): Profile {
  return {
    id: uid(),
    name: 'Catador',
    role: '',
    table_number: '',
    event_name: '',
  }
}

export function defaultSamples(): Sample[] {
  return [
    {
      id: uid(),
      code: '9650',
      name: 'Vino tinto reserva',
      category: 'Vinos Tranquilos',
      sort_order: 1,
    },
    {
      id: uid(),
      code: '9651',
      name: 'Vino blanco joven',
      category: 'Vinos Tranquilos',
      sort_order: 2,
    },
    {
      id: uid(),
      code: '9652',
      name: 'Espumoso brut',
      category: 'Espumosos',
      sort_order: 3,
    },
  ]
}

export function defaultSettings(): AppSettings {
  return {
    autoSave: true,
    showMedal: true,
    showCode: true,
    medalThresholds: { ...DEFAULT_THRESHOLDS },
    theme: 'verde',
    appName: 'CATARIS',
    appSubtitle: 'Cata profesional',
    logo: null,
  }
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function write<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value))
}

export const localStore = {
  getProfile(): Profile {
    return read(KEYS.profile, defaultProfile())
  },
  setProfile(profile: Profile) {
    write(KEYS.profile, profile)
  },
  getSamples(): Sample[] {
    const samples = read<Sample[] | null>(KEYS.samples, null)
    if (!samples || samples.length === 0) {
      const defaults = defaultSamples()
      write(KEYS.samples, defaults)
      return defaults
    }
    return samples.sort((a, b) => a.sort_order - b.sort_order)
  },
  setSamples(samples: Sample[]) {
    write(KEYS.samples, samples)
  },
  getScores(): ScoreRecord[] {
    const scores = read<ScoreRecord[]>(KEYS.scores, [])
    return scores.map((s) => ({
      ...s,
      notes: s.notes ?? '',
    }))
  },
  setScores(scores: ScoreRecord[]) {
    write(KEYS.scores, scores)
  },
  getSettings(): AppSettings {
    const raw = read<Partial<AppSettings> | null>(KEYS.settings, null)
    if (!raw) return defaultSettings()
    // Baremos guardados con bronce son anteriores al cambio a la norma OIV
    const stored = raw.medalThresholds as (AppSettings['medalThresholds'] & { bronce?: number }) | undefined
    const thresholds =
      !stored || 'bronce' in stored
        ? { ...DEFAULT_THRESHOLDS }
        : { gran_oro: stored.gran_oro, oro: stored.oro, plata: stored.plata }
    return {
      ...defaultSettings(),
      ...raw,
      medalThresholds: thresholds,
      showMedal: raw.showMedal ?? true,
      showCode: raw.showCode ?? true,
      theme: raw.theme && raw.theme in THEMES ? raw.theme : 'verde',
      appName: raw.appName?.trim() || 'CATARIS',
      appSubtitle: raw.appSubtitle ?? 'Cata profesional',
      logo: raw.logo ?? null,
    }
  },
  setSettings(settings: AppSettings) {
    write(KEYS.settings, settings)
  },
}
