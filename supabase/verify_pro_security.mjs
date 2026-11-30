/**
 * Verificación CATARIS PRO (PIN + tokens cortos).
 *   node --env-file=.env supabase/verify_pro_security.mjs
 */
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
if (!url || !key) {
  console.error('Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY')
  process.exit(1)
}

const sb = createClient(url, key)
const PIN = '2468'
const results = []

function ok(name, pass, detail = '') {
  results.push({ name, pass, detail })
  console.log(`${pass ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`)
}

async function expectDenied(label, promise) {
  const { data, error } = await promise
  if (error && /Could not find the table/i.test(error.message)) {
    ok(label, false, 'Tabla inexistente — ejecuta las migraciones PRO')
    return
  }
  const permissionDenied = !!(error && /permission|policy|denied|RLS/i.test(error.message))
  const empty = Array.isArray(data) && data.length === 0
  const leaked = Array.isArray(data) && data.length > 0
  ok(label, !leaked && (permissionDenied || empty), error?.message || `rows=${data?.length ?? 'null'}`)
}

async function main() {
  console.log('\n=== 1. Acceso directo ===\n')
  for (const table of ['pro_config', 'pro_tastings', 'pro_participants', 'pro_tasting_samples', 'pro_scores']) {
    await expectDenied(`SELECT ${table}`, sb.from(table).select('*').limit(5))
  }

  console.log('\n=== 2. Crear cata (PIN) ===\n')
  const { data: samples, error: sErr } = await sb.from('samples').select('id, name, code').order('sort_order').limit(3)
  if (sErr || !samples || samples.length < 1) {
    ok('Hay muestras', false, sErr?.message)
    process.exit(1)
  }
  ok('Hay muestras', true, String(samples.length))

  const { data: created, error: cErr } = await sb.rpc('pro_create_tasting', {
    p_pin: PIN,
    p_name: 'Verify UX PRO',
    p_sample_ids: samples.map((s) => s.id),
    p_participant_names: ['Ana', 'Bruno'],
  })
  if (cErr) {
    ok('pro_create_tasting', false, cErr.message)
    process.exit(1)
  }
  ok('pro_create_tasting', true)
  const adminToken = created.admin_token
  const tokens = created.participants.map((p) => p.access_token)
  ok('Token corto admin', adminToken.length <= 16 && adminToken.length >= 8, `len=${adminToken.length} → ${adminToken}`)
  ok('Tokens cortos catadores', tokens.every((t) => t.length <= 16 && t.length >= 8), tokens.join(', '))

  const { error: badPin } = await sb.rpc('pro_create_tasting', {
    p_pin: '0000',
    p_name: 'Hack',
    p_sample_ids: samples.map((s) => s.id),
    p_participant_names: ['X'],
  })
  ok('PIN inválido rechazado', !!badPin, badPin?.message)

  console.log('\n=== 3. Sesión + aislamiento ===\n')
  const { data: session, error: oErr } = await sb.rpc('pro_open_session', { p_token: tokens[0] })
  ok('pro_open_session', !oErr && session?.display_name === 'Ana', oErr?.message)

  const wineId = session.wines[0].sample_id
  const criteria = {
    limpidez: 5, color: 5, olfato_pureza: 10, intensidad_aromatica: 10,
    complejidad_aromatica: 10, sabor_pureza: 10, intensidad_sabores: 10,
    estructura: 10, persistencia: 10, equilibrio: 10, valoracion: 10,
  }
  await sb.rpc('pro_upsert_score', {
    p_token: tokens[0], p_sample_id: wineId, p_criteria: criteria,
    p_notes: 'privado', p_total: 100, p_medal: 'gran_oro', p_completed: true,
  })
  const { data: s2 } = await sb.rpc('pro_open_session', { p_token: tokens[1] })
  ok('Bruno no ve nota de Ana', !(s2?.scores || []).some((sc) => sc.notes === 'privado'))

  console.log('\n=== 4. Añadir catador + cierre ===\n')
  const { data: added, error: addErr } = await sb.rpc('pro_admin_add_participant', {
    p_admin_token: adminToken,
    p_display_name: 'Carla',
  })
  ok('pro_admin_add_participant', !addErr && added?.access_token?.length >= 8, addErr?.message || added?.access_token)

  const { error: closeErr } = await sb.rpc('pro_close_tasting', { p_admin_token: adminToken })
  ok('pro_close_tasting', !closeErr, closeErr?.message)

  const { error: afterClose } = await sb.rpc('pro_upsert_score', {
    p_token: tokens[1], p_sample_id: wineId, p_criteria: criteria,
    p_notes: 'no', p_total: 100, p_medal: 'oro', p_completed: true,
  })
  ok('Upsert bloqueado tras cierre', !!afterClose, afterClose?.message)

  console.log('\n=== Resumen ===\n')
  const failed = results.filter((r) => !r.pass)
  console.log(`${results.filter((r) => r.pass).length}/${results.length} OK`)
  if (failed.length) {
    failed.forEach((f) => console.log(`  - ${f.name}: ${f.detail}`))
    process.exit(1)
  }
  console.log('\nEjemplo de enlace corto:', `${url.replace(/\.supabase\.co.*/, '')}/cata/${tokens[0]}`.replace(/^https:\/\/[^/]+/, 'http://localhost:5173'))
  console.log('Token ejemplo:', tokens[0])
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
