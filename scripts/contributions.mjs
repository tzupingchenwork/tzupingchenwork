// Draws the last year of GitHub contributions as one bar per week.
// Usage: GH_TOKEN=... node scripts/contributions.mjs <login>
import fs from 'node:fs';

const login = process.argv[2];
const token = process.env.GH_TOKEN;
if (!login || !token) throw new Error('Usage: GH_TOKEN=... node scripts/contributions.mjs <login>');

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `bearer ${token}`, 'user-agent': 'profile-readme' },
  body: JSON.stringify({
    query: 'query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{firstDay contributionDays{contributionCount}}}}}}',
    variables: { login },
  }),
});
const json = await res.json();
const calendar = json.data?.user?.contributionsCollection?.contributionCalendar;
// Fail instead of replacing a good chart with an empty one.
if (!res.ok || !(calendar?.weeks.length >= 50)) throw new Error(`Unexpected API response (${res.status}): ${JSON.stringify(json.errors ?? calendar?.weeks.length)}`);

const weeks = calendar.weeks.map(w => ({ start: new Date(`${w.firstDay}T00:00:00Z`), n: w.contributionDays.reduce((sum, d) => sum + d.contributionCount, 0) }));
const peak = weeks.reduce((best, w) => (w.n > best.n ? w : best));
const month = (d, day) => d.toLocaleDateString('en-US', { month: 'short', ...(day && { day: 'numeric' }), timeZone: 'UTC' });
const total = calendar.totalContributions.toLocaleString('en-US');

const INK = '#1d1b3a', FONT = 'font-family="Segoe UI,-apple-system,Helvetica Neue,Arial,sans-serif"';
const text = (x, y, size, content, extra = '') => `<text x="${x.toFixed(1)}" y="${y}" font-size="${size}" fill="${INK}" ${FONT} ${extra}>${content}</text>`;

function draw({ width, height, pad, big, small, monthStep, top }) {
  const base = height - pad - small - 8;
  const pitch = (width - pad * 2) / weeks.length;
  const scale = (base - top) / peak.n;
  let bars = '', months = '', shown = 0;
  weeks.forEach((w, i) => {
    const x = pad + i * pitch, h = Math.max(2, w.n * scale);
    bars += `<rect x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${(pitch * 0.74).toFixed(1)}" height="${h.toFixed(1)}" fill="${w === peak ? '#d9481f' : '#6a56d6'}"/>`;
    const newMonth = i > 0 && w.start.getUTCMonth() !== weeks[i - 1].start.getUTCMonth();
    if (newMonth && shown++ % monthStep === 0 && x < width - pad - small * 2) months += text(x, height - pad, small, month(w.start));
  });
  const i = weeks.indexOf(peak), right = i > weeks.length / 2;
  const label = text(pad + (i + (right ? 0.74 : 0)) * pitch, top - 10, small, `Busiest week, ${month(peak.start, true)}: ${peak.n}`, `font-weight="600" text-anchor="${right ? 'end' : 'start'}"`);
  const title = `${total} contributions in the last year. Busiest week started ${month(peak.start, true)} with ${peak.n}.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}"><title>${title}</title><rect width="${width}" height="${height}" fill="#dcd6f7"/>${text(pad, pad + big * 0.72, big, total, 'font-weight="800"')}${text(pad, pad + big * 0.72 + small + 10, small, 'contributions in the last year, week by week')}${bars}${label}${months}</svg>\n`;
}

const save = (name, svg) => fs.writeFileSync(new URL(`../assets/${name}`, import.meta.url), svg);
save('contributions-wide.svg', draw({ width: 846, height: 340, pad: 28, big: 56, small: 18, monthStep: 1, top: 150 }));
save('contributions-tall.svg', draw({ width: 419, height: 330, pad: 24, big: 48, small: 16, monthStep: 2, top: 142 }));
console.log(`Drew ${weeks.length} weeks, ${total} contributions, peak ${peak.n}`);
