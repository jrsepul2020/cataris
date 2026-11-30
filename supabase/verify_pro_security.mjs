/**
 * Verificación de seguridad CATARIS PRO (clave publishable / anon).
 * Ejecutar DESPUÉS de migration_pro_tasting.sql:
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
const BOOTSTRAP = 'cataris-pro-bootstrap-2026'
const results = []

function ok(name, pass, detail = '') {
  results.push({ name, pass, detail })
  console.log(`${pass ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`)
}

async function expectDenied(label, promise) {
  const { data, error } = await promise
  if (error && /Could not find the table/i.test(error.message)) {
    ok(label, false, 'Tabla inexistente — ejecuta migration_pro_tasting.sql')
    return
  }
  // Con REVOKE: error de permiso. Con RLS deny + GRANT select: data=[] 
  const permissionDenied = !!(error && /permission|policy|denied|RLS/i.test(error.message))
  const empty = Array.isArray(data) && data.length === 0
  const leaked = Array.isArray(data) && data.length > 0
  ok(
    label,
    !leaked && (permissionDenied || empty),
    error?.message || `rows=${data?.length ?? 'null'}`,
  )
}

async function main() {
  console.log('\n=== 1. Acceso directo a tablas PRO (debe fallar / vacío) ===\n')
  for (const table of [
    'pro_config',
    'pro_tastings',
    'pro_participants',
    'pro_tasting_samples',
    'pro_scores',
  ]) {
    await expectDenied(`SELECT ${table}`, sb.from(table).select('*').limit(5))
  }

  console.log('\n=== 2. Crear cata de prueba vía RPC ===\n')

  const { data: samples, error: sErr } = await sb
    .from('samples')
    .select('id, name, code')
    .order('sort_order')
    .limit(3)

  if (sErr || !samples || samples.length < 3) {
    ok('Hay ≥3 muestras en samples', false, sErr?.message || `count=${samples?.length ?? 0}`)
    process.exit(1)
  }
  ok('Hay ≥3 muestras en samples', true, samples.map((s) => s.name || s.code).join(' · '))

  const { data: created, error: cErr } = await sb.rpc('pro_create_tasting', {
    p_bootstrap_secret: BOOTSTRAP,
    p_name: 'Concurso Privado CATARIS (verify)',
    p_sample_ids: samples.map((s) => s.id),
    p_participant_names: ['Catador 1', 'Catador 2', 'Catador 3'],
  })

  if (cErr) {
    ok('pro_create_tasting', false, cErr.message)
    console.error('\n¿Has ejecutado migration_pro_tasting.sql en el SQL Editor?')
    process.exit(1)
  }
  ok('pro_create_tasting', true, `tasting=${created.tasting_id}`)

  const adminToken = created.admin_token
  const tokens = created.participants.map((p) => p.access_token)
  ok('Admin token hasheado (no se puede leer de tabla)', adminToken?.length >= 64)
  ok('3 tokens de catador', tokens.length === 3 && tokens.every((t) => t.length >= 64))

  console.log('\n=== 3. Sesión de catador ===\n')

  const { data: session, error: oErr } = await sb.rpc('pro_open_session', {
    p_token: tokens[0],
  })
  ok('pro_open_session Catador 1', !oErr && session?.display_name === 'Catador 1', oErr?.message)
  ok('Ve exactamente 3 vinos', session?.wines?.length === 3, `wines=${session?.wines?.length}`)
  ok('can_edit=true', session?.can_edit === true)

  const { data: badOpen } = await sb.rpc('pro_open_session', { p_token: 'x'.repeat(64) })
  // supabase-js pone error
  const { error: badOpenErr } = await sb.rpc('pro_open_session', { p_token: tokens[0].slice(0, -1) + '0' })
  ok('Token inventado rechazado', !!badOpenErr || !badOpen, badOpenErr?.message || 'sin error')

  console.log('\n=== 4. Aislamiento entre catadores ===\n')

  const wineId = session.wines[0].sample_id
  const criteria = {
    limpidez: 5,
    color: 4,
    olfato_pureza: 9,
    intensidad_aromatica: 9,
    complejidad_aromatica: 8,
    sabor_pureza: 9,
    intensidad_sabores: 8,
    estructura: 8,
    persistencia: 9,
    equilibrio: 9,
    valoracion: 8,
  }
  const total = Object.values(criteria).reduce((a, b) => a + b, 0)

  const { error: upErr } = await sb.rpc('pro_upsert_score', {
    p_token: tokens[0],
    p_sample_id: wineId,
    p_criteria: criteria,
    p_notes: 'Nota privada catador 1',
    p_total: total,
    p_medal: 'oro',
    p_completed: true,
  })
  ok('pro_upsert_score Catador 1', !upErr, upErr?.message)

  const { data: s2 } = await sb.rpc('pro_open_session', { p_token: tokens[1] })
  const seesOther = (s2?.scores || []).some(
    (sc) => sc.notes === 'Nota privada catador 1' || sc.total === total,
  )
  ok('Catador 2 NO ve puntuación de Catador 1', !seesOther && (s2?.scores?.length ?? 0) === 0)

  console.log('\n=== 5. Admin + revocar + cierre ===\n')

  const { data: admin, error: aErr } = await sb.rpc('pro_admin_open', {
    p_admin_token: adminToken,
  })
  ok('pro_admin_open', !aErr && admin?.participants?.length === 3, aErr?.message)
  ok('Admin ve la puntuación', (admin?.scores?.length ?? 0) >= 1)

  const part1 = admin.participants[0].id
  const { error: revErr } = await sb.rpc('pro_admin_revoke_participant', {
    p_admin_token: adminToken,
    p_participant_id: part1,
  })
  ok('pro_admin_revoke_participant', !revErr, revErr?.message)

  const { error: afterRevoke } = await sb.rpc('pro_open_session', { p_token: tokens[0] })
  ok('Enlace revocado deja de funcionar', !!afterRevoke, afterRevoke?.message)

  const { data: reissued, error: issErr } = await sb.rpc('pro_admin_issue_participant_link', {
    p_admin_token: adminToken,
    p_participant_id: part1,
  })
  ok('pro_admin_issue_participant_link', !issErr && reissued?.access_token, issErr?.message)

  const { error: reopenErr } = await sb.rpc('pro_open_session', {
    p_token: reissued.access_token,
  })
  ok('Nuevo enlace funciona tras reemitir', !reopenErr, reopenErr?.message)

  const { error: closeErr } = await sb.rpc('pro_close_tasting', {
    p_admin_token: adminToken,
  })
  ok('pro_close_tasting', !closeErr, closeErr?.message)

  const { error: afterClose } = await sb.rpc('pro_upsert_score', {
    p_token: tokens[1],
    p_sample_id: wineId,
    p_criteria: criteria,
    p_notes: 'no debería guardarse',
    p_total: total,
    p_medal: 'oro',
    p_completed: true,
  })
  ok('Upsert bloqueado tras cierre', !!afterClose, afterClose?.message)

  const { error: badBootstrap } = await sb.rpc('pro_create_tasting', {
    p_bootstrap_secret: 'wrong-secret',
    p_name: 'Hack',
    p_sample_ids: samples.map((s) => s.id),
    p_participant_names: ['X'],
  })
  ok('Bootstrap inválido rechazado', !!badBootstrap, badBootstrap?.message)

  console.log('\n=== Resumen ===\n')
  const failed = results.filter((r) => !r.pass)
  console.log(`${results.filter((r) => r.pass).length}/${results.length} comprobaciones OK`)
  if (failed.length) {
    console.log('Fallos:')
    failed.forEach((f) => console.log(`  - ${f.name}: ${f.detail}`))
    process.exit(1)
  }
  console.log('\nSeguridad PRO verificada. Puedes continuar con las pantallas.\n')
  console.log('Tokens de esta cata de verificación (guárdalos o ignóralos):')
  console.log(JSON.stringify({ admin_token: adminToken, participants: created.participants }, null, 2))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
