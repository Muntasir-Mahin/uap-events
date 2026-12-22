import { describe, expect, it } from 'vitest'
import { addDays, campusNow, canMove, findClashes, formatTime, perSession, sessionsOf, toCalendar, toPublic, validate, venueToday, headline, countdown, campusMs, isFrom, audiencesFor, dept } from './events'

const now = { date: '2026-12-22', time: '11:00' }
const ev = (o) => ({ id: 'a', status: 'approved', title: 'T', dept: 'cse', venue: 'Auditorium', date: now.date, start: '10:00', end: '12:00', about: 'x', ...o })
const file = (type, size = 10) => ({ type, size })
const form = (o) => ({ title: 'T', organiser: 'Club', about: 'x', contactName: 'N', contactEmail: 'n@example.com', faculty: 'F', dept: 'cse', venue: 'Plaza', audience: 'Everyone at UAP', date: now.date, start: '12:00', end: '13:00', poster: file('image/png'), proof: file('application/pdf'), ...o })

describe('campus clock', () => {
  it('rolls to the next day at Dhaka midnight', () => {
    expect(campusNow(new Date('2026-12-21T17:59:00Z'))).toEqual({ date: '2026-12-21', time: '23:59' })
    expect(campusNow(new Date('2026-12-21T18:00:00Z'))).toEqual({ date: '2026-12-22', time: '00:00' })
  })
  it('crosses the year and formats noon and midnight', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect([formatTime('00:05'), formatTime('12:00')]).toEqual(['12:05\u00a0AM', '12:00\u00a0PM'])
  })
})

describe('venue board', () => {
  it('shows live, then next, and drops an event at its end time', () => {
    const list = [ev(), ev({ id: 'b', start: '14:00', end: '15:00' })]
    expect(venueToday(list, 'Auditorium', now)).toMatchObject({ live: true, main: { id: 'a' }, rest: [{ id: 'b' }] })
    expect(venueToday(list, 'Auditorium', { ...now, time: '12:00' })).toMatchObject({ live: false, main: { id: 'b' } })
    expect(venueToday(list, 'Auditorium', { ...now, time: '15:00' })).toMatchObject({ main: null, hadEvents: true })
  })
  it('never leads with a cancelled event or another venue', () => {
    const board = venueToday([ev({ status: 'cancelled' }), ev({ id: 'c', venue: 'Plaza' })], 'Auditorium', now)
    expect(board.main).toBeNull()
    expect(board.cancelled).toHaveLength(1)
  })
})

describe('clashes', () => {
  const booked = [ev({ id: 'b' })]
  it('finds overlaps but allows back-to-back events', () => {
    expect(findClashes(ev({ start: '11:59', end: '13:00' }), booked)).toHaveLength(1)
    expect(findClashes(ev({ start: '12:00', end: '13:00' }), booked)).toHaveLength(0)
    expect(findClashes(ev({ venue: 'Plaza' }), booked)).toHaveLength(0)
  })
  it('ignores itself and unpublished events', () => {
    expect(findClashes(ev({ id: 'b' }), booked)).toHaveLength(0)
    expect(findClashes(ev(), [ev({ id: 'z', status: 'pending' })])).toHaveLength(0)
  })
})

describe('privacy and review', () => {
  it('hides unpublished events completely', () => {
    for (const status of ['pending', 'changes', 'rejected']) expect(toPublic(ev({ status }))).toBeNull()
    expect(toPublic(ev({ hidden: true }))).toBeNull()
  })
  it('never gives students proof, contacts, notes or the private link', () => {
    const out = toPublic(ev({ proof: {}, contactEmail: 'x', contactName: 'x', faculty: 'x', token: 'x', note: 'x' }))
    for (const k of ['proof', 'contactEmail', 'contactName', 'faculty', 'token', 'note']) expect(out).not.toHaveProperty(k)
  })
  it('only allows sensible decisions', () => {
    expect(canMove('pending', 'approved')).toBe(true)
    expect(canMove('rejected', 'approved')).toBe(false)
    expect(canMove('changes', 'approved')).toBe(false)
  })
})

describe('form checks', () => {
  it('accepts a complete form', () => expect(validate(form(), now)).toEqual({}))
  it('requires poster and proof, and refuses unsafe or large files', () => {
    expect(validate(form({ poster: null, proof: null }), now)).toHaveProperty('proof')
    expect(validate(form({ poster: file('image/svg+xml') }), now)).toHaveProperty('poster')
    expect(validate(form({ proof: file('text/html') }), now)).toHaveProperty('proof')
    expect(validate(form({ poster: file('image/png', 16e6) }), now)).toHaveProperty('poster')
  })
  it('refuses past dates, past times and reversed times', () => {
    expect(validate(form({ date: '2026-12-21' }), now)).toHaveProperty(['s0.date'])
    expect(validate(form({ start: '09:00', end: '10:00' }), now)).toHaveProperty(['s0.end'])
    expect(validate(form({ start: '14:00', end: '14:00' }), now)).toHaveProperty(['s0.end'])
  })
})

it('writes calendar times in UTC and escapes text', () => {
  const ics = toCalendar(ev({ title: 'Law, Ethics; AI' }))
  expect(ics).toContain('DTSTART:20261222T040000Z')
  expect(ics).toContain('SUMMARY:Law\\, Ethics\\; AI')
})

describe('sessions', () => {
  const plaza = { label: 'Ideas', venue: 'Plaza', date: now.date, start: '09:00', end: '14:00' }
  const hall = { label: '', venue: 'Auditorium', date: now.date, start: '15:00', end: '18:00' }
  const two = ev({ sessions: [hall, plaza] })
  it('puts one event on both venue boards at the right times', () => {
    const rows = perSession([two])
    expect(venueToday(rows, 'Plaza', now)).toMatchObject({ live: true, main: { id: 'a', end: '14:00' } })
    expect(venueToday(rows, 'Auditorium', now)).toMatchObject({ live: false, main: { id: 'a', start: '15:00' } })
    expect(sessionsOf(two)).toEqual([plaza, hall])
    expect(sessionsOf(ev())).toHaveLength(1)
  })
  it('finds clashes in any session', () => {
    expect(findClashes(ev({ id: 'b', start: '17:00', end: '19:00' }), [two])).toHaveLength(1)
    expect(findClashes({ ...two, id: 'b' }, [ev({ venue: 'Plaza', start: '14:00', end: '15:00' })])).toHaveLength(0)
  })
  it('checks each one, in the order shown on the form', () => {
    const check = (sessions, saved) => Object.keys(validate(form({ sessions }), now, saved))
    expect(check([hall, plaza])).toEqual([])
    expect(check([hall, { ...plaza, date: '' }])).toEqual(['s1.date'])
    expect(check([plaza, { ...plaza, start: '13:00', end: '15:00' }])).toEqual(['s1.start'])
    expect(check([hall, { ...hall, date: '2027-03-22' }])).toEqual(['s1.date'])
    const early = { ...plaza, start: '08:00', end: '09:00' }
    expect(check([early, hall])).toEqual(['s0.end'])
    expect(check([early, hall], [early])).toEqual([])
  })
  it('go to the calendar one by one', () => {
    const ics = toCalendar(two)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
    expect(ics).toContain('SUMMARY:T: Ideas')
  })
})

describe('the stage clock', () => {
  const now = { date: '2026-03-02', time: '11:00' }
  const row = (id, date, start, end, status = 'approved') => ({ id, date, start, end, status, venue: 'Plaza' })
  it('counts to the next start, even on another day', () => {
    expect(headline([row('b', '2026-03-05', '09:00', '10:00'), row('a', '2026-03-03', '09:00', '10:00')], now)).toMatchObject({ live: 0, starts: true, event: { id: 'a' } })
  })
  it('counts to the next start today while something is on, otherwise to the end of what is on', () => {
    const on = row('on', '2026-03-02', '10:00', '12:00')
    expect(headline([on, row('later', '2026-03-02', '14:00', '15:00')], now)).toMatchObject({ live: 1, starts: true, event: { id: 'later' } })
    expect(headline([on, row('later', '2026-03-03', '14:00', '15:00')], now)).toMatchObject({ live: 1, starts: false, event: { id: 'on' } })
  })
  it('ignores finished and cancelled events', () => {
    expect(headline([row('x', '2026-03-02', '08:00', '09:00'), row('y', '2026-03-02', '14:00', '15:00', 'cancelled')], now)).toEqual({ live: 0, event: null, starts: false })
  })
  it('shows days only when there are any', () => {
    const at = campusMs('2026-03-02', '11:00')
    expect(countdown(campusMs('2026-03-02', '12:30') - at)).toEqual([['01', 'hr'], ['30', 'min'], ['00', 'sec']])
    expect(countdown(campusMs('2026-03-04', '11:01') - at)[0]).toEqual(['2', 'days'])
    expect(countdown(-5000)).toEqual([['00', 'hr'], ['00', 'min'], ['00', 'sec']])
  })
})

describe('events that do not belong to one department', () => {
  it('can come from a central club or the whole university', () => {
    expect(validate(form({ dept: 'central' }), now)).toEqual({})
    expect(validate(form({ dept: 'uap', audience: 'Open to the public' }), now)).toEqual({})
    expect(dept('central').name).toBe('Central club')
  })
  it('cannot be for one department only', () => {
    expect(validate(form({ dept: 'uap', audience: 'This department only' }), now)).toHaveProperty('audience')
    expect(validate(form({ dept: 'cse', audience: 'This department only' }), now)).toEqual({})
    expect(audiencesFor('central')).not.toContain('This department only')
  })
  it('shows whole-university events under every department, but not under central clubs', () => {
    const shown = (from, by) => isFrom(ev({ dept: from }), by)
    expect(shown('uap', 'cse')).toBe(true)
    expect(shown('uap', '')).toBe(true)
    expect(shown('uap', 'central')).toBe(false)
    expect(shown('central', 'cse')).toBe(false)
    expect(shown('law', 'cse')).toBe(false)
    expect(shown('law', 'uap')).toBe(false)
  })
})
