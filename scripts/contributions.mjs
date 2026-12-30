// Draws the last year of GitHub contributions as isometric columns.
// Usage: GH_TOKEN=... node scripts/contributions.mjs <login>
import fs from 'node:fs';

const login = process.argv[2];
const token = process.env.GH_TOKEN;
if (!login || !token) throw new Error('Usage: GH_TOKEN=... node scripts/contributions.mjs <login>');

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `bearer ${token}`, 'user-agent': 'profile-readme' },
  body: JSON.stringify({
    query: 'query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{contributionCount weekday}}}}}}',
    variables: { login },
  }),
});
const json = await res.json();
const weeks = json.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
// Fail instead of replacing a good chart with an empty one.
if (!res.ok || !weeks || weeks.length < 50) throw new Error(`Unexpected API response (${res.status}): ${JSON.stringify(json.errors ?? weeks?.length)}`);

const WARM = [['#ffe39a', '#e0bd62', '#efcf7c'], ['#ffcf56', '#d8a42a', '#ecba40'], ['#f58a4b', '#c9622a', '#df753a'], ['#e4572e', '#a83614', '#c84622']];
const EMPTY = { light: ['#dfe7e3', '#c9d4cf', '#d3ddd8'], dark: ['#27323a', '#1a2329', '#202a31'] };
const level = n => (n === 0 ? 0 : n < 5 ? 1 : n < 15 ? 2 : n < 35 ? 3 : 4);
const f = n => n.toFixed(1);

function draw(theme) {
  const palette = [EMPTY[theme], ...WARM];
  const a = 6.4, b = 3.4; // half width and half depth of a column
  const columns = weeks.slice(-53).map((week, i) => week.contributionDays.map(({ weekday: j, contributionCount: n }) => {
    const h = n ? 4 + Math.min(72, Math.sqrt(n) * 7) : 2;
    const cx = 10 + i * 15.2 + j * 5.6, cy = 80 + i * 1 + j * 8.6;
    const [top, left, right] = palette[level(n)];
    const y = f(cy - h), H = f(h);
    return `<path d="M${f(cx - a)} ${y}l${a} ${b}v${H}l-${a}-${b}z" fill="${left}"/><path d="M${f(cx + a)} ${y}l-${a} ${b}v${H}l${a}-${b}z" fill="${right}"/><path d="M${f(cx - a)} ${y}l${a}-${b} ${a} ${b}-${a} ${b}z" fill="${top}"/>`;
  }).join('')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="846" height="196" viewBox="0 0 846 196" role="img" aria-label="GitHub contributions over the last year"><title>GitHub contributions over the last year</title>${columns}</svg>\n`;
}

for (const theme of ['light', 'dark']) fs.writeFileSync(new URL(`../assets/contributions-${theme}.svg`, import.meta.url), draw(theme));
console.log(`Drew ${weeks.length} weeks`);
