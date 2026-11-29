import type { Profile, Sample, ScoreRecord, AppSettings } from '../types'
import { DEFAULT_THRESHOLDS } from '../data/criteria'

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
    medalThresholds: { ...DEFAULT_THRESHOLDS },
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
    return {
      ...defaultSettings(),
      ...raw,
      medalThresholds: {
        ...DEFAULT_THRESHOLDS,
        ...(raw.medalThresholds ?? {}),
      },
      showMedal: raw.showMedal ?? true,
    }
  },
  setSettings(settings: AppSettings) {
    write(KEYS.settings, settings)
  },
}
