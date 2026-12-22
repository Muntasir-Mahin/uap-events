import { addDays } from './events'

// Invented events, clearly marked as samples. Dates move so the demo always has a "today".
const rows = [
  [0, '10:00', '12:30', 'Auditorium', 'cse', 'AI in Healthcare', 'Programming club', 'A guest talk on how hospitals use machine learning to read scans, followed by questions from students.', 'approved', 'Guest speaker from industry'],
  [0, '14:00', '16:00', 'Auditorium', 'law', 'Moot Court Final', 'Moot court society', 'Two student teams argue a constitutional case in front of a panel of judges.', 'approved', ''],
  [0, '09:30', '17:00', 'Plaza', 'central', 'Winter Book Fair', 'Literary club', 'Second-hand books, student zines and open-mic readings through the day.', 'approved', ''],
  [0, '17:30', '19:00', 'Auditorium', 'bba', 'Startup Pitch Night', 'Business club', 'Student founders pitch for five minutes each.', 'cancelled', ''],
  [1, '11:00', '13:00', 'Auditorium', 'pharmacy', 'Antibiotics and Us', 'Pharmacy students’ forum', 'A seminar on safe antibiotic use and why resistance is growing.', 'approved', 'Guest speaker from a hospital'],
  [1, '10:00', '16:00', 'Plaza', 'arch', 'Models in the Open', 'Architecture studio', 'Final-year studio models on display. The makers will be there to explain their work.', 'approved', ''],
  [2, '10:00', '12:00', 'Plaza', 'civil', 'Bridge Breaking Contest', 'Civil engineering club', 'Teams load-test bridges made only from sticks and glue. The strongest one wins.', 'approved', ''],
  [2, '15:00', '17:00', 'Auditorium', 'eee', 'Solar for Dhaka Rooftops', 'Robotics and energy club', 'A practical session on sizing a small rooftop solar system.', 'approved', 'Guest engineer'],
  [5, '10:30', '12:30', 'Auditorium', 'uap', 'Your First CV', 'Career club', 'Bring a printed CV and get feedback at the table.', 'approved', ''],
  [6, '14:00', '17:00', 'Plaza', 'cse', 'Build Night Kick-off', 'Programming club', 'Meet a team and choose a project for the winter build night.', 'approved', ''],
  [2, '16:00', '18:00', 'Auditorium', 'english', 'One-Act Play Evening', 'Drama club', 'Three short plays written and performed by students.', 'pending', ''],
  [3, '11:00', '12:30', 'Auditorium', 'law', 'Know Your Rights Online', 'Law society', 'What the law says about privacy, screenshots and online harassment.', 'pending', 'Guest lawyer'],
]

const EXTRA = { 1: { label: 'Judges’ results', venue: 'Plaza', start: '17:15', end: '18:30' } }

export function makeSamples(today, proof) {
  return rows.map(([day, start, end, venue, dept, title, organiser, about, status, speaker], i) => ({
    id: `sample-${i + 1}`, token: `sample-link-${i + 1}`, sample: true,
    date: addDays(today, day), start, end, venue, dept, title, organiser, about, status, speaker,
    ...(EXTRA[i] && { sessions: [{ label: 'Final round', venue, date: addDays(today, day), start, end }, { date: addDays(today, day), ...EXTRA[i] }] }),
    audience: 'Everyone at UAP', poster: null, proof,
    contactName: 'Sample organiser', contactEmail: 'organiser@example.com', faculty: 'Sample faculty member',
    note: status === 'cancelled' ? 'The organisers will share a new date.' : '',
    submittedAt: `${addDays(today, -1)}T0${i % 9}:30:00Z`,
  }))
}
