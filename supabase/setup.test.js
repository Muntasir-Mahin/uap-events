// Runs setup.sql and then every update on a real local Postgres, with small stand-ins for Supabase's own auth and storage tables.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

const ADMIN = '00000000-0000-4000-8000-00000000000a'
const STUDENT = '00000000-0000-4000-8000-00000000000b'
let db, old
const soon = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)
const details = (o) => JSON.stringify({ title: 'Talk', dept: 'cse', organiser: 'Club', venue: 'Plaza', date: soon, start: '10:00', end: '11:00', about: 'x', speaker: '', audience: 'Everyone at UAP', contactName: 'N', contactEmail: 'n@example.com', faculty: 'F', ...o })

async function as(role, user, sql, args = [], ip = '1.1.1.1') {
  await db.exec(`reset role; select set_config('test.uid', '${user ?? ''}', false); select set_config('request.headers', '{"cf-connecting-ip":"${ip}"}', false); set role ${role}`)
  try { return (await db.query(sql, args)).rows } finally { await db.exec('reset role') }
}
const anon = (sql, args, ip) => as('anon', null, sql, args, ip)
const admin = (sql, args) => as('authenticated', ADMIN, sql, args)
const student = (sql, args) => as('authenticated', STUDENT, sql, args)
const upload = (bucket, name) => anon('insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, name])
async function pass(files = true) {
  const [{ start_upload: id }] = await anon('select start_upload()')
  if (files) { await upload('posters', `${id}/poster.jpg`); await upload('proofs', `${id}/proof.pdf`) }
  return id
}
async function submit(o) {
  const id = await pass()
  const [{ submit_event: token }] = await anon('select submit_event($1, $2)', [id, details(o)])
  return { id, token }
}
const decide = (id, to, why = '') => admin('select decide_event($1, $2, $3)', [id, to, why])

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    create schema storage; grant usage on schema storage to anon, authenticated;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, created_at timestamptz default now(), unique (bucket_id, name));
    alter table storage.objects enable row level security; grant all on storage.objects to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    insert into auth.users values ('${ADMIN}', 'a@example.com'), ('${STUDENT}', 's@example.com');`)
  await db.exec(readFileSync(new URL('./setup.sql', import.meta.url), 'utf8'))
  await db.exec(`insert into public.admins values ('${ADMIN}')`)
  // An event saved before the update, already over, to prove that the update keeps it.
  const { token, id } = await submit()
  await db.exec("update public.events set date = '2026-01-05'")
  await db.exec(readFileSync(new URL('./update-1.sql', import.meta.url), 'utf8'))
  const row = (await db.query('select title, sessions from public.events')).rows[0]
  const was = { venue: 'Plaza', date: '2026-01-05', start: '10:00', end: '11:00' }
  await admin('select edit_event($1, $2)', [id, details({ ...was, title: 'Fixed typo' })])
  await admin('select edit_event($1, $2)', [id, details({ sessions: [was, { venue: 'Auditorium', date: '2026-01-05', start: '15:00', end: '16:00' }] })]).catch((e) => { row.late = e.message })
  await admin('select edit_event($1, $2)', [id, details({ title: 'Too far', sessions: [was, { venue: 'Auditorium', date: soon, start: '15:00', end: '16:00' }] })]).catch((e) => { row.far = e.message })
  await db.exec(readFileSync(new URL('./update-2.sql', import.meta.url), 'utf8'))
  // Stand-ins for Supabase's pg_net (sends web requests) and Vault (keeps secrets).
  await db.exec(`
    create schema vault; create table vault.decrypted_secrets (name text, decrypted_secret text);
    create schema net; grant usage on schema net to public;
    create table net.sent (id bigserial, url text, body jsonb);
    create table net._http_response (id bigint, status_code int, content text, timed_out boolean);
    create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 2000)
      returns bigint language plpgsql as $$
      declare n bigint;
      begin
        if http_post.url ~ '\\s' then raise exception 'invalid URL "%"', http_post.url; end if; -- the real one does this too
        insert into net.sent (url, body) values (http_post.url, http_post.body) returning id into n;
        return n;
      end $$;`)
  const update3 = readFileSync(new URL('./update-3.sql', import.meta.url), 'utf8')
  await db.exec(update3.replace(/^create extension.*$/m, ''))
  await db.exec(readFileSync(new URL('./update-4.sql', import.meta.url), 'utf8'))
  old = { ...row, after: (await anon('select get_request($1) r', [token]))[0].r.title }
})
beforeEach(() => db.exec('reset role; delete from public.events; delete from private.uploads; delete from public.photos; delete from storage.objects'))

describe('what students can see', () => {
  it('only published and cancelled events', async () => {
    const { id } = await submit()
    const seen = async () => (await anon('select status from events')).map((r) => r.status)
    expect(await seen()).toEqual([])
    expect(await student('select * from events')).toEqual([])
    await decide(id, 'approved'); expect(await seen()).toEqual(['approved'])
    await decide(id, 'cancelled', 'Hall closed'); expect(await seen()).toEqual(['cancelled'])
  })
  it('never contacts, proof, admins or upload passes, even when signed in', async () => {
    const { id } = await submit(); await decide(id, 'approved')
    await expect(anon('select * from event_requests')).rejects.toThrow(/permission denied/)
    expect(await student('select * from event_requests')).toEqual([])
    expect(await anon('select * from storage.objects')).toEqual([])
    expect(await student('select * from storage.objects')).toEqual([])
    await expect(student('select * from admins')).rejects.toThrow(/permission denied/)
    await expect(anon('select * from private.uploads')).rejects.toThrow(/permission denied/)
    expect((await admin('select contact_email from event_requests'))[0].contact_email).toBe('n@example.com')
    expect((await admin("select name from storage.objects where bucket_id = 'proofs'"))).toEqual([{ name: `${id}/proof.pdf` }])
  })
})

describe('what outsiders cannot change', () => {
  it('tables directly', async () => {
    const { id } = await submit()
    for (const who of [anon, student, admin]) {
      await expect(who("update events set status = 'approved'")).rejects.toThrow(/permission denied/)
      await expect(who('delete from events')).rejects.toThrow(/permission denied/)
      await expect(who('insert into admins values ($1)', [STUDENT])).rejects.toThrow(/permission denied/)
    }
    await expect(anon("select decide_event($1, 'approved')", [id])).rejects.toThrow(/permission denied/)
    await expect(student("select decide_event($1, 'approved')", [id])).rejects.toThrow('Only admins')
    await expect(student('select edit_event($1, $2)', [id, details()])).rejects.toThrow('Only admins')
    await expect(anon('select private.save_details($1, $2, null)', [id, details()])).rejects.toThrow(/permission denied/)
  })
  it('status, by adding it to the form', async () => {
    const { id } = await submit({ status: 'approved', note: 'x' })
    expect((await admin('select status, note from events where id = $1', [id]))[0]).toEqual({ status: 'pending', note: '' })
  })
})

describe('uploads', () => {
  it('need a pass, an allowed name and an unused pass', async () => {
    const id = await pass(false)
    await expect(upload('posters', 'free/poster.jpg')).rejects.toThrow(/row-level security/)
    await expect(upload('posters', `${id}/other.html`)).rejects.toThrow(/row-level security/)
    await expect(upload('proofs', `${id}/poster.jpg`)).rejects.toThrow(/row-level security/)
    const used = await submit()
    await expect(upload('proofs', `${used.id}/proof.jpg`)).rejects.toThrow(/row-level security/)
    await expect(anon('select submit_event($1, $2)', [used.id, details()])).rejects.toThrow('expired')
  })
  it('are required before submitting', async () => {
    const id = await pass(false)
    await expect(anon('select submit_event($1, $2)', [id, details()])).rejects.toThrow('poster did not arrive')
    await upload('posters', `${id}/poster.jpg`)
    await expect(anon('select submit_event($1, $2)', [id, details()])).rejects.toThrow('proof did not arrive')
    await upload('proofs', `${id}/proof.jpg`)
    expect(await anon('select submit_event($1, $2)', [id, details()])).toHaveLength(1)
  })
  it('are limited per address and per day', async () => {
    for (let i = 0; i < 20; i++) await anon('select start_upload()')
    await expect(anon('select start_upload()')).rejects.toThrow('Too many')
    expect(await anon('select start_upload()', [], '2.2.2.2')).toHaveLength(1)
    await db.exec('insert into private.uploads (ip) select i::text from generate_series(1, 60) i')
    await expect(anon('select start_upload()', [], '3.3.3.3')).rejects.toThrow('Too many')
  })
})

describe('requests', () => {
  it('follow the private link, and can be fixed only when asked', async () => {
    const { id, token } = await submit()
    const get = async () => (await anon('select get_request($1) r', [token]))[0].r
    expect(await get()).toMatchObject({ id, status: 'pending', contact_email: 'n@example.com' })
    expect((await anon('select get_request($1) r', [STUDENT]))[0]?.r ?? null).toBeNull()
    await expect(anon('select resubmit_event($1, $2)', [token, details()])).rejects.toThrow('no longer')
    await decide(id, 'changes', 'Fix time')
    const p = await pass(false); await upload('posters', `${p}/poster.jpg`)
    await anon('select resubmit_event($1, $2, $3)', [token, details({ start: '09:00' }), p])
    expect(await get()).toMatchObject({ status: 'pending', note: '', start_time: '09:00:00', poster_path: `${p}/poster.jpg`, proof_path: `${id}/proof.pdf` })
  })
  it('reject bad details, and undo everything when they do', async () => {
    for (const bad of [{ date: '2020-01-01' }, { end: '09:00' }, { dept: 'hack' }, { title: '' }, { title: 'x'.repeat(91) }, { venue: 'Roof' }, { contactEmail: 'nope' }, { faculty: null }]) await expect(submit(bad), JSON.stringify(bad)).rejects.toThrow()
    expect(await admin('select * from events')).toEqual([])
  })
  it('allow only sensible decisions, with reasons', async () => {
    const { id } = await submit()
    await expect(decide(id, 'rejected')).rejects.toThrow('reason')
    await decide(id, 'rejected', 'No proof')
    await expect(decide(id, 'approved')).rejects.toThrow('already changed')
    await decide(id, 'pending'); await decide(id, 'approved')
    await admin('select edit_event($1, $2)', [id, details({ title: 'New name' })])
    expect(await anon('select title, status from events')).toEqual([{ title: 'New name', status: 'approved' }])
  })
})

describe('sessions', () => {
  const plaza = { label: 'Idea submission', venue: 'Plaza', date: soon, start: '09:00', end: '14:00' }
  const hall = { label: '', venue: 'Auditorium', date: soon, start: '15:00', end: '18:00' }
  it('are added to events saved before the update, which can still be edited', () => {
    expect(old).toMatchObject({ title: 'Talk', after: 'Fixed typo', sessions: [{ label: '', venue: 'Plaza', date: '2026-01-05', start: '10:00', end: '11:00' }] })
    expect(old.late).toContain('has passed')
    expect(old.far).toContain('60 days')
  })
  it('are saved in order, with the first one in the main columns', async () => {
    const { id } = await submit({ sessions: [hall, plaza] })
    await decide(id, 'approved')
    const [row] = await anon('select sessions, venue, start_time from events')
    expect(row).toEqual({ sessions: [plaza, hall], venue: 'Plaza', start_time: '09:00:00' })
    await admin('select edit_event($1, $2)', [id, details({ sessions: [hall] })])
    expect((await anon('select sessions, venue from events'))[0]).toEqual({ sessions: [hall], venue: 'Auditorium' })
  })
  it('refuse bad lists', async () => {
    const bad = [[], {}, 'x', null, Array(7).fill(plaza), [plaza, { ...plaza, start: '13:00', end: '15:00' }], [plaza, { ...hall, end: '15:00' }],
      [plaza, { ...hall, venue: 'Roof' }], [plaza, { ...hall, date: '2020-01-01' }], [plaza, { ...hall, date: null }], [{ ...plaza, label: 'x'.repeat(61) }]]
    for (const sessions of bad) await expect(submit({ sessions }), JSON.stringify(sessions)).rejects.toThrow()
    expect(await admin('select * from events')).toEqual([])
  })
})

describe('photos', () => {
  const path = '00000000-0000-4000-8000-0000000000aa.jpg'
  const add = 'insert into photos (path, caption) values ($1, $2)'
  const file = "insert into storage.objects (bucket_id, name) values ('gallery', $1)"
  it('are added and removed by admins only, and seen by everyone', async () => {
    await expect(anon(add, [path, ''])).rejects.toThrow(/permission denied/)
    await expect(student(add, [path, ''])).rejects.toThrow(/row-level security/)
    await expect(anon(file, [path])).rejects.toThrow(/row-level security/)
    await expect(student(file, [path])).rejects.toThrow(/row-level security/)
    await admin(file, [path]); await admin(add, [path, 'Book fair'])
    expect(await anon('select path, caption from photos')).toEqual([{ path, caption: 'Book fair' }])
    await student('delete from photos'); await student('delete from storage.objects')
    expect(await admin('select path from photos')).toHaveLength(1)
    expect(await admin('select name from storage.objects')).toHaveLength(1)
    await expect(admin(add, ['../x.html', ''])).rejects.toThrow(/check/)
    await admin('delete from photos'); await admin('delete from storage.objects')
    expect(await anon('select * from photos')).toEqual([])
  })
})

describe('finished events', () => {
  // Sessions cannot be sent in the past, so move the saved event there.
  const finish = (id) => db.query(`update events set sessions = '[{"label":"","venue":"Plaza","date":"2026-01-05","start":"10:00","end":"11:00"}]' where id = $1`, [id])
  const seen = async () => (await anon('select id from events')).length
  it('can be hidden and shown again, by admins only', async () => {
    const { id, token } = await submit(); await decide(id, 'approved')
    await expect(admin('select hide_event($1, true)', [id])).rejects.toThrow('that are over')
    await finish(id)
    expect(await seen()).toBe(1)
    await expect(anon('select hide_event($1, true)', [id])).rejects.toThrow(/permission denied/)
    await expect(student('select hide_event($1, true)', [id])).rejects.toThrow('Only admins')
    await admin('select hide_event($1, true)', [id])
    expect(await seen()).toBe(0)
    expect(await student('select id from events')).toEqual([])
    expect(await admin('select id from events')).toHaveLength(1)
    expect((await anon('select get_request($1) r', [token]))[0].r.id).toBe(id)
    await admin('select hide_event($1, false)', [id])
    expect(await seen()).toBe(1)
  })
  it('can be deleted with contacts and every file, by admins only', async () => {
    const other = await submit()
    const { id, token } = await submit(); await decide(id, 'changes', 'New poster please')
    const p = await pass(); await anon('select resubmit_event($1, $2, $3)', [token, details(), p]); await decide(id, 'approved')
    await expect(admin('select * from delete_event($1)', [id])).rejects.toThrow('that are over')
    await finish(id)
    await expect(anon('select * from delete_event($1)', [id])).rejects.toThrow(/permission denied/)
    await expect(student('select * from delete_event($1)', [id])).rejects.toThrow('Only admins')
    await student('delete from storage.objects')
    const files = await admin('select * from delete_event($1)', [id])
    expect(files.map((f) => `${f.bucket}/${f.path}`).sort()).toEqual([`posters/${id}/poster.jpg`, `posters/${p}/poster.jpg`, `proofs/${id}/proof.pdf`, `proofs/${p}/proof.pdf`].sort())
    for (const f of files) await admin('delete from storage.objects where bucket_id = $1 and name = $2', [f.bucket, f.path])
    expect((await admin('select event_id from event_requests')).map((r) => r.event_id)).toEqual([other.id])
    expect(await admin('select name from storage.objects')).toHaveLength(2)
    expect((await anon('select get_request($1) r', [token]))[0]?.r ?? null).toBeNull()
  })
})

describe('events that do not belong to one department', () => {
  it('are accepted from central clubs and the whole university', async () => {
    const { id } = await submit({ dept: 'central' })
    await submit({ dept: 'uap', audience: 'Open to the public' })
    await decide(id, 'approved')
    expect(await anon('select dept from events')).toEqual([{ dept: 'central' }])
  })
  it('cannot be for one department only', async () => {
    await expect(submit({ dept: 'uap', audience: 'This department only' })).rejects.toThrow(/events_audience_fits_dept/)
    expect((await submit({ audience: 'This department only' })).token).toBeTruthy()
  })
})

describe('Telegram messages', () => {
  const TOKEN = '123456789:' + 'TEST_token-that-is-not-real-0000000'
  const sql = async (q, args) => (await db.query(q, args)).rows
  const sent = () => sql('select url, body from net.sent order by id')
  const connect = async () => (await sql('select private.connect_telegram() c'))[0].c
  const answer = (status, content) => sql('insert into net._http_response select max(id), $1::int, $2::text, false from net.sent', [status, JSON.stringify(content)])
  const code = async () => (await sql('select code from private.telegram'))[0].code
  const linked = async (site = null) => {
    await sql("insert into vault.decrypted_secrets values ('telegram_bot_token', $1)", [TOKEN])
    await sql("update private.telegram set chat_id = '77', site = $1", [site])
  }
  beforeEach(() => db.exec(`delete from vault.decrypted_secrets; truncate net.sent, net._http_response; update private.telegram set chat_id = null, site = null, asked = null, asked_at = null`))

  it('connects only to the chat that sent the code', async () => {
    expect(await connect()).toMatch(/No token yet/)
    await sql("insert into vault.decrypted_secrets values ('telegram_bot_token', 'wrong')")
    await expect(connect()).rejects.toThrow(/token in Vault is not complete/)
    // Copied from BotFather with the words around it, and an empty line at the end.
    await sql('update vault.decrypted_secrets set decrypted_secret = $1', [`Use this token to access the HTTP API:\n${TOKEN}\n`])
    expect(await connect()).toMatch(/Asking Telegram/)
    expect(await connect()).toMatch(/Asking Telegram/)
    expect(await sent()).toEqual([{ url: `https://api.telegram.org/bot${TOKEN}/getUpdates`, body: { offset: -100, allowed_updates: ['message'] } }])
    await answer(401, { ok: false })
    expect(await connect()).toMatch(/did not accept the token/)
    await connect()
    await answer(200, { ok: true, result: [{ update_id: 1, message: { chat: { id: 5 }, text: '/start' } }, { update_id: 2, my_chat_member: {} }] })
    expect(await connect()).toContain(`Send ${await code()} to your bot`)
    await connect()
    await answer(200, { ok: true, result: [{ update_id: 3, message: { chat: { id: -1001234567890 }, text: `${await code()}@uap_events_bot` } }, { update_id: 4, message: { chat: { id: 5 }, text: 'hi' } }] })
    expect(await connect()).toMatch(/^Connected/)
    expect((await sent()).at(-1)).toMatchObject({ url: `https://api.telegram.org/bot${TOKEN}/sendMessage`, body: { chat_id: '-1001234567890' } })
    expect(await connect()).toMatch(/test message/)
  })
  it('tells the admin about new and fixed requests, with no private details', async () => {
    await linked()
    const { id, token } = await submit({ title: 'Robot Day', sessions: [{ venue: 'Plaza', date: soon, start: '09:00', end: '14:00' }, { venue: 'Auditorium', date: soon, start: '15:00', end: '18:00' }], contactName: 'Secret Name', faculty: 'Secret Faculty' })
    const day = new Date(soon).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/^(\w+),? /, '$1, ').replace('Sept', 'Sep')
    expect((await sent()).map((m) => m.body.text)).toEqual([`New event to review\n\nRobot Day\nClub\nPlaza, ${day}, 9:00 AM to 2:00 PM\nAuditorium, ${day}, 3:00 PM to 6:00 PM\n\nOpen Admin on the site to check it.`])
    await admin('select edit_event($1, $2)', [id, details()])
    await decide(id, 'changes', 'Fix the title')
    expect(await sent()).toHaveLength(1)
    await sql("update private.telegram set site = 'https://uap.example'")
    await anon('select resubmit_event($1, $2)', [token, details({ title: 'Robot Day 2' })])
    const { text } = (await sent()).at(-1).body
    expect(text).toContain('Event fixed and sent again\n\nRobot Day 2')
    expect(text).toContain(`https://uap.example/admin/${id}?tab=waiting`)
    expect(JSON.stringify(await sent())).not.toMatch(/Secret|n@example|proof/)
  })
  it('never stops a club from sending an event', async () => {
    await submit() // not connected
    expect(await sent()).toEqual([])
    await linked()
    await db.exec('alter table net.sent rename to broken')
    try { expect((await submit()).token).toBeTruthy() } finally { await db.exec('alter table net.broken rename to sent') }
  })
  it('keeps the settings and functions away from visitors', async () => {
    for (const who of [anon, student, admin]) {
      await expect(who('select * from private.telegram')).rejects.toThrow(/permission denied/)
      await expect(who("select private.say('spam')")).rejects.toThrow(/permission denied/)
      await expect(who('select private.connect_telegram()')).rejects.toThrow(/permission denied/)
    }
  })
})
