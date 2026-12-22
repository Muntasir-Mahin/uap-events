// Illustrated posters for the invented sample events. Real events show the uploaded poster instead.
const Words = ({ x = 22, y, size, lead = 1, font, fill, lines, anchor }) => (
  <text x={x} y={y} fill={fill} fontSize={size} fontFamily={`'${font}', sans-serif`} fontWeight={font === 'Unbounded' ? 700 : 400} textAnchor={anchor}>
    {lines.map((l, i) => <tspan key={l} x={x} dy={i ? size * lead : 0}>{l}</tspan>)}
  </text>
)
const Bg = ({ c }) => <rect width="300" height="400" fill={c} />
const HEART = ['.XX...XX.', 'XXXX.XXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....']

const Capsule = ({ x, y, r, a, b, s = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <path d="M0-22h-34a22 22 0 0 0 0 44H0z" fill={a} /><path d="M0-22h34a22 22 0 0 1 0 44H0z" fill={b} />
    <path d="M-34-11H34" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".55" />
  </g>
)
const Tower = ({ x, y, w, h, l, r, t }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M0 0 ${w} ${w / 2}V${w / 2 - h}L0 ${-h}z`} fill={l} /><path d={`M${w} ${w / 2} ${2 * w} 0V${-h}L${w} ${w / 2 - h}z`} fill={r} /><path d={`M0 ${-h} ${w} ${-h - w / 2} ${2 * w} ${-h} ${w} ${w / 2 - h}z`} fill={t} />
  </g>
)

export const SAMPLE_POSTERS = {
  'sample-1': <><Bg c="#0c2d73" />
    <Words y={52} size={33} lead={1.12} font="Unbounded" fill="#fff" lines={['AI in', 'Healthcare']} />
    {HEART.flatMap((row, y) => [...row].map((c, x) => c === 'X' && <rect key={`${x}-${y}`} x={24 + x * 28} y={126 + y * 28} width="25" height="25" fill={(x * 5 + y * 3) % 7 === 0 ? '#ffb3a5' : (x + y) % 5 === 0 ? '#ff8d7a' : '#ff5f4a'} />))}
    <path d="M0 232h88l16-36 26 78 24-94 20 52h126" fill="none" stroke="#fff" strokeWidth="9" strokeLinejoin="round" /></>,
  'sample-2': <><Bg c="#7d1f2d" /><circle cx="150" cy="236" r="118" fill="#94303c" />
    <g stroke="#f4c96b" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M150 138v210M104 352h92M60 176l180-24M60 176 32 256M60 176l28 80M240 152l-28 80M240 152l28 80" /></g>
    <path d="M22 256h76a38 38 0 0 1-76 0zM202 232h76a38 38 0 0 1-76 0z" fill="#f4c96b" /><circle cx="150" cy="134" r="13" fill="#f4c96b" />
    <Words x={150} anchor="middle" y={58} size={47} lead={0.98} font="Abril Fatface" fill="#ffeccf" lines={['Moot Court', 'Final']} /></>,
  'sample-3': <><Bg c="#bfe4f2" />
    {[[30, 150], [82, 128], [140, 142], [205, 122], [262, 148], [52, 196], [246, 200], [276, 88], [18, 92], [178, 170]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill="#fff" />)}
    {[[40, 352, 224, '#17375e'], [58, 318, 190, '#e2503f'], [34, 284, 206, '#f3b32f'], [70, 250, 176, '#2d7d5f'], [52, 216, 186, '#17375e']].map(([x, y, w, c]) => <g key={y}><rect x={x} y={y} width={w} height="32" rx="3" fill={c} /><rect x={x + 18} y={y} width="9" height="32" fill="#fff" opacity=".55" /><rect x={x + w - 34} y={y + 11} width="22" height="10" fill="#fff" opacity=".55" /></g>)}
    <path d="M96 216q54-34 54 0 0-34 54 0v-36q-54-30-54 4 0-34-54-4z" fill="#fff" stroke="#17375e" strokeWidth="4" strokeLinejoin="round" />
    <path d="M0 384h300v16H0z" fill="#fff" /><Words y={56} size={44} lead={1} font="Caprasimo" fill="#17375e" lines={['Winter', 'Book Fair']} /></>,
  'sample-4': <><Bg c="#1d2140" /><path d="M150-20 10 400h280z" fill="#ffd34d" /><ellipse cx="150" cy="372" rx="128" ry="22" fill="#fff0b8" />
    <path d="M146 262h8v104h-8zM116 362h68v10h-68z" fill="#1d2140" /><rect x="118" y="158" width="64" height="104" rx="32" fill="#e4472f" /><path d="M118 192h64M118 212h64" stroke="#1d2140" strokeWidth="6" />
    <Words x={150} anchor="middle" y={50} size={38} lead={0.98} font="Bowlby One" fill="#fff" lines={['Startup']} /><Words x={150} anchor="middle" y={92} size={28} lead={1.1} font="Bowlby One" fill="#1d2140" lines={['Pitch', 'Night']} /></>,
  'sample-5': <><Bg c="#d8f0e2" />
    <Capsule x={92} y={196} r={-28} a="#ff6f59" b="#fff" s={1.35} /><Capsule x={214} y={232} r={38} a="#0f5c55" b="#ffc94d" s={1.35} /><Capsule x={96} y={314} r={18} a="#ffc94d" b="#fff" s={1.35} /><Capsule x={232} y={342} r={-42} a="#ff6f59" b="#0f5c55" s={1.2} /><Capsule x={262} y={146} r={-12} a="#fff" b="#0f5c55" s={0.9} />
    <Words y={58} size={34} lead={1.04} font="Bowlby One" fill="#0f5c55" lines={['Antibiotics', 'and us']} /></>,
  'sample-6': <><Bg c="#f15a3c" /><path d="M150 210 330 300 150 390-30 300z" fill="#d6452a" />
    <Tower x={104} y={262} w={46} h={104} l="#ffd9c9" r="#ffb49b" t="#fff" /><Tower x={34} y={300} w={42} h={56} l="#1f3a4d" r="#152937" t="#355a73" /><Tower x={184} y={302} w={42} h={82} l="#ffd15c" r="#e9ae2c" t="#ffe7a3" /><Tower x={112} y={342} w={38} h={34} l="#ffd9c9" r="#ffb49b" t="#fff" />
    <Words y={50} size={33} lead={1.08} font="Unbounded" fill="#fff" lines={['Models in', 'the open']} /></>,
  'sample-7': <><Bg c="#ffd034" />
    <g fill="none" stroke="#17191c" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round"><path d="M-6 300h132M-6 300l34-66 32 66 32-66 30 66M28 234h66" /><path d="M174 316 306 286M174 316l22-70 42 56 24-68 38 54M196 246l66-12" /></g>
    <path d="m150 190-18 52 22-6-12 54 40-70-24 6 14-36z" fill="#e4362a" /><path d="M0 340h84v60H0zM216 340h84v60h-84z" fill="#17191c" /><path d="M84 384q16-10 33 0t33 0 33 0 33 0v16H84z" fill="#2f86c9" />
    <Words y={52} size={36} lead={1.1} font="Bowlby One" fill="#17191c" lines={['Bridge', 'breaking', 'contest']} /></>,
  'sample-8': <><Bg c="#ff9040" /><circle cx="196" cy="222" r="86" fill="#ffe38f" /><circle cx="196" cy="222" r="110" fill="none" stroke="#ffe38f" strokeWidth="5" strokeDasharray="4 18" strokeLinecap="round" />
    <path d="M0 292h70v-44h54v66h62v-38h64v26h50v98H0z" fill="#24405f" /><path d="M0 344h108v-24h92v34h100v46H0z" fill="#152a42" />
    {[[14, 268, 1], [134, 290, 1], [198, 252, 1]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y}) skewX(-18)`}><path d="M0 0h52v24H0z" fill="#3f9bd8" stroke="#fff" strokeWidth="3" /><path d="M17 0v24M35 0v24M0 12h52" stroke="#fff" strokeWidth="2" /></g>)}
    {[20, 52, 126, 160, 222, 256].map((x, i) => <rect key={x} x={x} y={366 - (i % 2) * 6} width="14" height="16" fill="#ffd66b" />)}
    <Words y={54} size={40} lead={0.98} font="Caprasimo" fill="#152a42" lines={['Solar for', 'Dhaka', 'rooftops']} /></>,
  'sample-9': <><Bg c="#2b6e57" /><g transform="rotate(7 160 260)"><rect x="64" y="146" width="190" height="270" fill="#17473a" opacity=".5" transform="translate(9 9)" /><rect x="64" y="146" width="190" height="270" fill="#fff" /><circle cx="112" cy="196" r="28" fill="#ffc94d" /><path d="M99 201q13 14 26 0" fill="none" stroke="#17332b" strokeWidth="4" strokeLinecap="round" /><circle cx="103" cy="190" r="3.5" fill="#17332b" /><circle cx="121" cy="190" r="3.5" fill="#17332b" />
      <path d="M156 184h74M156 204h48M84 250h146M84 270h118M84 306h146M84 326h92" stroke="#b9ccc4" strokeWidth="9" strokeLinecap="round" /><path d="m150 354 16 16 34-40" fill="none" stroke="#e4503b" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" /></g>
    <Words y={56} size={46} lead={0.98} font="Caprasimo" fill="#ffe7ad" lines={['Your first', 'CV']} /></>,
  'sample-10': <><Bg c="#132433" /><circle cx="244" cy="146" r="24" fill="#ffe9a8" />
    <path d="M30 184h240v216H30z" fill="#24435a" />{[0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3, 4].map((x) => <rect key={`${x}${y}`} x={48 + x * 43} y={202 + y * 50} width="32" height="36" fill={(x * 3 + y * 2) % 4 === 0 ? '#ff7a4d' : (x + y) % 3 === 0 ? '#1a3040' : '#ffce54'} />))}
    <Words y={54} size={34} lead={1.1} font="Unbounded" fill="#fff" lines={['Build night', 'kick-off']} /></>,
  'sample-11': <><Bg c="#2a1220" /><ellipse cx="150" cy="380" rx="130" ry="40" fill="#e9b44c" />
    <path d="M0 0h92q-4 230-60 400H0zM300 0h-92q4 230 60 400h32z" fill="#c22b36" /><path d="M30 0q4 220-18 400M62 0q2 220-34 400M270 0q-4 220 18 400M238 0q-2 220 34 400" fill="none" stroke="#8f1a28" strokeWidth="7" />
    <g transform="rotate(-10 122 286)"><path d="M80 236h84v44a42 46 0 0 1-84 0z" fill="#fff1d6" /><path d="M96 264h16M132 264h16M102 292q20 24 40 0" fill="none" stroke="#2a1220" strokeWidth="6" strokeLinecap="round" /></g>
    <g transform="rotate(10 186 320)"><path d="M146 272h84v44a42 46 0 0 1-84 0z" fill="#5fb3b0" /><path d="M162 300h16M198 300h16M168 338q20-22 40 0" fill="none" stroke="#2a1220" strokeWidth="6" strokeLinecap="round" /></g>
    <Words x={150} anchor="middle" y={92} size={44} lead={0.98} font="Abril Fatface" fill="#ffeccf" lines={['One-act', 'play', 'evening']} /></>,
  'sample-12': <><Bg c="#f6c5b8" /><rect x="78" y="150" width="144" height="264" rx="20" fill="#1c2f57" /><rect x="90" y="172" width="120" height="240" fill="#fff" />
    <path d="M126 262v-20a24 24 0 0 1 48 0v20" fill="none" stroke="#1c2f57" strokeWidth="10" /><rect x="112" y="258" width="76" height="62" rx="8" fill="#e4503b" /><circle cx="150" cy="284" r="8" fill="#fff" /><path d="M147 288h6v16h-6z" fill="#fff" />
    <path d="M18 214h76a10 10 0 0 1 10 10v28a10 10 0 0 1-10 10H50l-18 16v-16H18z" fill="#ffd35c" /><path d="M282 326h-70a10 10 0 0 0-10 10v28a10 10 0 0 0 10 10h40l18 16v-16h12z" fill="#5aa9b5" />
    <Words y={54} size={39} lead={0.98} font="Bowlby One" fill="#1c2f57" lines={['Know your', 'rights']} /><Words y={130} size={26} font="Bowlby One" fill="#e4503b" lines={['online']} /></>,
}
