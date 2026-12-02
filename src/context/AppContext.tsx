import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type {
  AppSettings,
  CriterionId,
  Profile,
  Sample,
  ScoreMap,
  ScoreRecord,
} from '../types'
import {
  calcCompleted,
  calcTotal,
  getMedal,
  isComplete,
  sheetKindFromCategory,
  TOTAL_CRITERIA,
} from '../data/criteria'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { applyTheme } from '../data/themes'
import { defaultProfile, localStore } from '../lib/storage'

const TASTER_KEY = 'cataris'

function randomUniqueCode(samples: Sample[]): string {
  const taken = new Set(samples.map((s) => s.code).filter(Boolean))
  for (let digits = 4; ; digits++) {
    const min = 10 ** (digits - 1)
    const span = 9 * min
    if (taken.size < span) {
      for (let attempt = 0; attempt < 200; attempt++) {
        const code = String(min + Math.floor(Math.random() * span))
        if (!taken.has(code)) return code
      }
    }
  }
}

interface AppContextValue {
  ready: boolean
  demoMode: boolean
  profile: Profile
  samples: Sample[]
  scores: ScoreRecord[]
  settings: AppSettings
  updateProfile: (patch: Partial<Profile>) => Promise<void>
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
  /** Si no se indica código, se asigna uno aleatorio de 4 cifras que no exista */
  addSample: (data: Omit<Sample, 'id' | 'sort_order'>) => Promise<Sample>
  updateSample: (id: string, patch: Partial<Sample>) => Promise<void>
  deleteSample: (id: string) => Promise<void>
  getScoreForSample: (sampleId: string) => ScoreRecord | undefined
  setCriterion: (
    sampleId: string,
    criterionId: CriterionId,
    value: number,
  ) => Promise<void>
  setNotes: (sampleId: string, notes: string) => Promise<void>
  saveScore: (sampleId: string) => Promise<void>
  resetScore: (sampleId: string) => Promise<void>
  completedCount: number
  refresh: () => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

function emptyScore(sampleId: string): ScoreRecord {
  return {
    id: crypto.randomUUID(),
    sample_id: sampleId,
    taster_name: TASTER_KEY,
    criteria: {},
    total: 0,
    medal: 'pendiente',
    completed: false,
    notes: '',
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [profile, setProfile] = useState<Profile>(defaultProfile())
  const [samples, setSamples] = useState<Sample[]>([])
  const [scores, setScores] = useState<ScoreRecord[]>([])
  const [settings, setSettings] = useState<AppSettings>(() => localStore.getSettings())

  const demoMode = !isSupabaseConfigured

  useEffect(() => {
    applyTheme(settings.theme)
  }, [settings.theme])

  useEffect(() => {
    document.title = settings.appName
  }, [settings.appName])

  const loadLocal = useCallback(() => {
    setProfile(localStore.getProfile())
    setSamples(localStore.getSamples())
    setScores(localStore.getScores())
    setSettings(localStore.getSettings())
  }, [])

  const loadRemote = useCallback(async () => {
    if (!supabase) {
      loadLocal()
      return
    }
    try {
      const [profilesRes, samplesRes, scoresRes] = await Promise.all([
        supabase.from('profiles').select('*').limit(1).maybeSingle(),
        supabase.from('samples').select('*').order('sort_order'),
        supabase.from('scores').select('*'),
      ])

      if (profilesRes.data) {
        setProfile({
          id: profilesRes.data.id,
          name: profilesRes.data.name,
          role: profilesRes.data.role,
          table_number: profilesRes.data.table_number,
          event_name: profilesRes.data.event_name,
        })
      } else {
        setProfile(localStore.getProfile())
      }

      if (samplesRes.data && samplesRes.data.length > 0) {
        setSamples(samplesRes.data as Sample[])
      } else {
        setSamples(localStore.getSamples())
      }

      if (scoresRes.data) {
        setScores(
          (scoresRes.data as ScoreRecord[]).map((s) => ({
            ...s,
            criteria: (s.criteria ?? {}) as ScoreMap,
            notes: s.notes ?? '',
          })),
        )
      } else {
        setScores(localStore.getScores())
      }

      setSettings(localStore.getSettings())
    } catch {
      loadLocal()
    }
  }, [loadLocal])

  const refresh = useCallback(async () => {
    if (demoMode) loadLocal()
    else await loadRemote()
  }, [demoMode, loadLocal, loadRemote])

  useEffect(() => {
    ;(async () => {
      try {
        if (demoMode) loadLocal()
        else await loadRemote()
      } finally {
        setReady(true)
      }
    })()
  }, [demoMode, loadLocal, loadRemote])

  const persistScores = useCallback(
    async (next: ScoreRecord[], changed?: ScoreRecord) => {
      setScores(next)
      localStore.setScores(next)
      if (!demoMode && supabase && changed) {
        await supabase.from('scores').upsert({
          id: changed.id,
          sample_id: changed.sample_id,
          taster_name: changed.taster_name,
          criteria: changed.criteria,
          total: changed.total,
          medal: changed.medal,
          completed: changed.completed,
          notes: changed.notes ?? '',
          updated_at: new Date().toISOString(),
        })
      }
    },
    [demoMode],
  )

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      const next = { ...profile, ...patch }
      setProfile(next)
      localStore.setProfile(next)
      if (!demoMode && supabase) {
        await supabase.from('profiles').upsert({
          id: next.id,
          name: next.name,
          role: next.role,
          table_number: next.table_number,
          event_name: next.event_name,
          updated_at: new Date().toISOString(),
        })
      }
    },
    [demoMode, profile],
  )

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = {
        ...prev,
        ...patch,
        medalThresholds: {
          ...prev.medalThresholds,
          ...(patch.medalThresholds ?? {}),
        },
      }
      localStore.setSettings(next)
      return next
    })
  }, [])

  const addSample = useCallback(
    async (data: Omit<Sample, 'id' | 'sort_order'>) => {
      const sample: Sample = {
        id: crypto.randomUUID(),
        sort_order: samples.length + 1,
        created_at: new Date().toISOString(),
        ...data,
        code: data.code?.trim() || randomUniqueCode(samples),
      }
      const next = [...samples, sample]
      setSamples(next)
      localStore.setSamples(next)
      if (!demoMode && supabase) {
        await supabase.from('samples').insert(sample)
      }
      return sample
    },
    [demoMode, samples],
  )

  const updateSample = useCallback(
    async (id: string, patch: Partial<Sample>) => {
      const next = samples.map((s) => (s.id === id ? { ...s, ...patch } : s))
      setSamples(next)
      localStore.setSamples(next)
      if (!demoMode && supabase) {
        await supabase
          .from('samples')
          .update({ ...patch, updated_at: new Date().toISOString() })
          .eq('id', id)
      }
    },
    [demoMode, samples],
  )

  const deleteSample = useCallback(
    async (id: string) => {
      const next = samples.filter((s) => s.id !== id)
      setSamples(next)
      localStore.setSamples(next)
      const nextScores = scores.filter((s) => s.sample_id !== id)
      setScores(nextScores)
      localStore.setScores(nextScores)
      if (!demoMode && supabase) {
        await supabase.from('samples').delete().eq('id', id)
      }
    },
    [demoMode, samples, scores],
  )

  const getScoreForSample = useCallback(
    (sampleId: string) =>
      scores.find(
        (s) => s.sample_id === sampleId && s.taster_name === TASTER_KEY,
      ),
    [scores],
  )

  const setCriterion = useCallback(
    async (sampleId: string, criterionId: CriterionId, value: number) => {
      const existing = scores.find(
        (s) => s.sample_id === sampleId && s.taster_name === TASTER_KEY,
      )
      const sample = samples.find((s) => s.id === sampleId)
      const sheetKind = sheetKindFromCategory(sample?.category)
      const base = existing ?? emptyScore(sampleId)
      const criteria = { ...base.criteria, [criterionId]: value }
      const total = calcTotal(criteria)
      const completed = isComplete(criteria, sheetKind)
      const medal = getMedal(total, completed, settings.medalThresholds)
      const updated: ScoreRecord = {
        ...base,
        criteria,
        total,
        completed,
        medal,
        updated_at: new Date().toISOString(),
      }
      const next = existing
        ? scores.map((s) => (s.id === existing.id ? updated : s))
        : [...scores, updated]
      await persistScores(next, updated)
    },
    [scores, samples, settings.medalThresholds, persistScores],
  )

  const setNotes = useCallback(
    async (sampleId: string, notes: string) => {
      const existing = scores.find(
        (s) => s.sample_id === sampleId && s.taster_name === TASTER_KEY,
      )
      const base = existing ?? emptyScore(sampleId)
      const updated: ScoreRecord = {
        ...base,
        notes,
        updated_at: new Date().toISOString(),
      }
      const next = existing
        ? scores.map((s) => (s.id === existing.id ? updated : s))
        : [...scores, updated]
      await persistScores(next, updated)
    },
    [scores, persistScores],
  )

  const saveScore = useCallback(
    async (sampleId: string) => {
      const existing = scores.find(
        (s) => s.sample_id === sampleId && s.taster_name === TASTER_KEY,
      )
      const record = existing ?? emptyScore(sampleId)
      const updated: ScoreRecord = {
        ...record,
        updated_at: new Date().toISOString(),
      }
      const next = existing
        ? scores.map((s) => (s.id === existing.id ? updated : s))
        : [...scores, updated]
      await persistScores(next, updated)
    },
    [scores, persistScores],
  )

  const resetScore = useCallback(
    async (sampleId: string) => {
      const next = scores.filter(
        (s) => !(s.sample_id === sampleId && s.taster_name === TASTER_KEY),
      )
      setScores(next)
      localStore.setScores(next)
      if (!demoMode && supabase) {
        await supabase
          .from('scores')
          .delete()
          .eq('sample_id', sampleId)
          .eq('taster_name', TASTER_KEY)
      }
    },
    [demoMode, scores],
  )

  const completedCount = useMemo(
    () =>
      samples.filter((sample) => {
        const score = scores.find(
          (s) => s.sample_id === sample.id && s.taster_name === TASTER_KEY,
        )
        return score?.completed
      }).length,
    [samples, scores],
  )

  const value: AppContextValue = {
    ready,
    demoMode,
    profile,
    samples,
    scores,
    settings,
    updateProfile,
    updateSettings,
    addSample,
    updateSample,
    deleteSample,
    getScoreForSample,
    setCriterion,
    setNotes,
    saveScore,
    resetScore,
    completedCount,
    refresh,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider')
  return ctx
}

export { TOTAL_CRITERIA, calcCompleted }
