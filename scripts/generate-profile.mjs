import { mkdirSync, writeFileSync } from 'node:fs';

const USER = 'ganeshmgk67';
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error('GITHUB_TOKEN is required to read contribution data.');

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${TOKEN}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'neon-profile-generator',
      ...options.headers,
    },
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${url}`);
  return response.json();
}

const today = new Date();
const yearStart = new Date(Date.UTC(today.getUTCFullYear(), 0, 1)).toISOString();
const contributions = await request('https://api.github.com/graphql', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    query: `query($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions totalPullRequestContributions totalIssueContributions
          contributionCalendar { totalContributions
            weeks { contributionDays { contributionCount date } }
          }
        }
      }
    }`,
    variables: { login: USER, from: yearStart, to: today.toISOString() },
  }),
});
if (contributions.errors?.length) throw new Error(contributions.errors.map((error) => error.message).join('; '));
const collection = contributions.data?.user?.contributionsCollection;
if (!collection) throw new Error(`No contribution data returned for ${USER}.`);

const repos = await request(`https://api.github.com/users/${USER}/repos?per_page=100&type=owner&sort=updated`);
const publicRepos = repos.filter((repo) => !repo.fork);
const languages = {};
const languageResults = await Promise.all(publicRepos.filter((repo) => repo.size > 0).map(async (repo) => ({
  name: repo.name,
  counts: await request(repo.languages_url),
})));
for (const result of languageResults) {
  for (const [name, bytes] of Object.entries(result.counts)) languages[name] = (languages[name] ?? 0) + bytes;
}
const languageList = Object.entries(languages).sort((a, b) => b[1] - a[1]).slice(0, 6);
const languageTotal = languageList.reduce((total, [, bytes]) => total + bytes, 0) || 1;
const totalStars = publicRepos.reduce((total, repo) => total + repo.stargazers_count, 0);
const preferredProjects = [
  'Smart-Library-seat-allocation-platform',
  'Digital-library-Management-testing-and-automation',
  'online-booking-system',
  'RETROFEEDBACK',
];
const projects = preferredProjects.map((name) => publicRepos.find((repo) => repo.name === name)).filter(Boolean);
const weeks = collection.contributionCalendar.weeks.slice(-52);
const days = weeks.flatMap((week) => week.contributionDays);
const maxContribution = Math.max(1, ...days.map((day) => day.contributionCount));
let longestStreak = 0;
let activeStreak = 0;
for (const day of days) {
  activeStreak = day.contributionCount ? activeStreak + 1 : 0;
  longestStreak = Math.max(longestStreak, activeStreak);
}
const updated = today.toISOString().slice(0, 10);

const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
const themes = {
  dark: { bg: '#0b0811', panel: '#120d1b', fg: '#fff0f8', muted: '#c5a9bb', pink: '#ff3ca6', aqua: '#65f5e3', track: '#302033', soft: '#190f20' },
  light: { bg: '#fff8fc', panel: '#ffffff', fg: '#321328', muted: '#805c72', pink: '#d60072', aqua: '#007f78', track: '#f3dce8', soft: '#fff0f7' },
};

function render(themeName, colors) {
  const out = [];
  const add = (value) => out.push(value);
  const txt = (x, y, value, size = 18, color = colors.fg, weight = 400, extra = '') => add(`<text x="${x}" y="${y}" fill="${color}" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="${size}" font-weight="${weight}" ${extra}>${esc(value)}</text>`);
  const card = (x, y, w, h, delay = 0) => add(`<rect class="tube" x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${colors.panel}" stroke="${colors.pink}" stroke-width="2" style="animation-delay:${delay}s"/>`);
  const heading = (x, y, value, detail = '') => { txt(x, y, value, 23, colors.fg, 700); if (detail) txt(948, y, detail, 12, colors.muted, 400, 'text-anchor="end"'); add(`<path d="M${x} ${y + 15} H948" stroke="${colors.track}" stroke-width="1"/>`); };

  add(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1710" viewBox="0 0 1000 1710" role="img" aria-labelledby="title desc"><title id="title">GaneshKumar — neon developer profile</title><desc id="desc">Animated neon profile with live GitHub metrics, languages, contributions, and projects.</desc><defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter><style>@keyframes draw{to{stroke-dashoffset:0}}@keyframes pulse{0%,100%{opacity:.72}50%{opacity:1;filter:url(#glow)}}.tube{stroke-dasharray:1800;stroke-dashoffset:1800;animation:draw 2.4s ease-out forwards,pulse 3.8s ease-in-out 2.4s infinite}.accent{filter:url(#glow);animation:pulse 3.2s ease-in-out infinite}.bar{transform-box:fill-box;transform-origin:left;animation:grow 1.8s ease-out both}@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}</style></defs><rect width="1000" height="1710" rx="24" fill="${colors.bg}"/>`);
  card(28, 28, 944, 260, 0);
  add(`<circle cx="170" cy="158" r="83" fill="${colors.soft}" stroke="${colors.pink}" stroke-width="3" class="accent"/><circle cx="170" cy="158" r="69" fill="none" stroke="${colors.aqua}" stroke-width="1.5" stroke-dasharray="8 8"/>`);
  txt(170, 175, 'GK', 55, colors.pink, 700, 'text-anchor="middle" class="accent"');
  txt(300, 116, 'HELLO, I’M', 15, colors.aqua, 700, 'letter-spacing="4"');
  txt(300, 180, 'GaneshKumar', 52, colors.pink, 700, 'class="accent"');
  txt(302, 218, 'Developer · building useful web applications', 20, colors.fg, 500);
  txt(302, 252, 'India  /  Open to learning, building & collaborating', 14, colors.muted, 400);
  txt(58, 341, 'ABOUT', 23, colors.fg, 700); txt(948, 341, 'A little about what I build', 12, colors.muted, 400, 'text-anchor="end"');
  card(28, 365, 944, 86, 0.2);
  txt(54, 402, 'I build practical software across web apps, booking flows and library tools.', 17, colors.fg, 500);
  txt(54, 430, 'Recent work also includes test automation, feedback analytics and accessible interfaces.', 16, colors.muted, 400);

  heading(50, 500, 'GITHUB IN THIS YEAR', `${today.getUTCFullYear()} · public activity`);
  const metrics = [
    ['COMMITS', collection.totalCommitContributions],
    ['PULL REQUESTS', collection.totalPullRequestContributions],
    ['ISSUES', collection.totalIssueContributions],
    ['STARS', totalStars],
    ['REPOSITORIES', publicRepos.length],
  ];
  metrics.forEach(([label, value], index) => {
    const x = 28 + index * 190;
    card(x, 525, 178, 102, 0.35 + index * 0.12);
    txt(x + 18, 574, Number(value).toLocaleString('en-US'), 31, colors.pink, 700, 'class="accent"');
    txt(x + 18, 606, label, 11, colors.muted, 700, 'letter-spacing="1"');
  });

  heading(50, 680, 'STACK', 'Languages found across public repositories');
  const stack = languageList.slice(0, 6);
  stack.forEach(([name], index) => {
    const x = 28 + index * 158;
    card(x, 706, 146, 76, 0.8 + index * 0.1);
    add(`<circle cx="${x + 24}" cy="744" r="5" fill="${index % 2 ? colors.aqua : colors.pink}" class="accent"/>`);
    txt(x + 39, 750, name, 15, colors.fg, 600);
  });

  heading(50, 842, 'LANGUAGES', 'Share of detected code');
  languageList.slice(0, 5).forEach(([name, bytes], index) => {
    const y = 876 + index * 34;
    const share = Math.round((bytes / languageTotal) * 100);
    txt(52, y + 14, name, 14, colors.fg, 500);
    add(`<rect x="210" y="${y}" width="650" height="13" rx="7" fill="${colors.track}"/><rect class="bar" x="210" y="${y}" width="${Math.max(3, 650 * bytes / languageTotal)}" height="13" rx="7" fill="${index % 2 ? colors.aqua : colors.pink}" style="animation-delay:${index * 0.15}s"/>`);
    txt(940, y + 13, `${share}%`, 13, colors.muted, 500, 'text-anchor="end"');
  });

  heading(50, 1080, 'CONTRIBUTIONS', `${collection.contributionCalendar.totalContributions.toLocaleString('en-US')} contributions · ${today.getUTCFullYear()}`);
  card(28, 1100, 944, 198, 1.1);
  const gridX = 108; const gridY = 1132; const cell = 10; const gap = 4;
  for (let weekIndex = 0; weekIndex < weeks.length; weekIndex += 1) {
    for (let dayIndex = 0; dayIndex < weeks[weekIndex].contributionDays.length; dayIndex += 1) {
      const day = weeks[weekIndex].contributionDays[dayIndex];
      const level = day.contributionCount === 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((day.contributionCount / maxContribution) * 4)));
      const fill = level === 0 ? colors.track : [colors.track, colors.pink, '#f46bbc', '#bd2d83', colors.aqua][level];
      add(`<rect x="${gridX + weekIndex * (cell + gap)}" y="${gridY + dayIndex * (cell + gap)}" width="${cell}" height="${cell}" rx="2" fill="${fill}" opacity="${level ? 0.9 : 0.72}" class="${level ? 'accent' : ''}" style="animation-delay:${weekIndex * 0.025}s"><title>${day.contributionCount} contributions on ${day.date}</title></rect>`);
    }
  }
  txt(58, 1150, 'Mon', 10, colors.muted); txt(58, 1192, 'Wed', 10, colors.muted); txt(58, 1234, 'Fri', 10, colors.muted);
  txt(58, 1276, `Longest streak: ${longestStreak} days`, 11, colors.muted);

  heading(50, 1360, 'FEATURED PROJECTS', 'Open a project below to explore the code');
  projects.forEach((repo, index) => {
    const x = 28 + (index % 2) * 480;
    const y = 1385 + Math.floor(index / 2) * 118;
    card(x, y, 464, 102, 1.3 + index * 0.15);
    txt(x + 20, y + 38, repo.name.replaceAll('-', ' '), 17, colors.pink, 700);
    const description = (repo.description || 'Explore this project on GitHub.').slice(0, 76);
    txt(x + 20, y + 66, description, 12, colors.muted, 400);
    txt(x + 20, y + 88, `★ ${repo.stargazers_count}   ·   ${repo.language || 'Repository'}`, 11, colors.aqua, 600);
  });
  add(`<path d="M50 1635 H950" stroke="${colors.track}" stroke-width="1"/>`);
  txt(50, 1672, 'Thanks for stopping by.', 22, colors.pink, 700, 'class="accent"');
  txt(950, 1672, `Updated ${updated} · ${themeName} mode`, 12, colors.muted, 400, 'text-anchor="end"');
  add('</svg>');
  return out.join('\n');
}

mkdirSync('assets', { recursive: true });
for (const [name, colors] of Object.entries(themes)) {
  writeFileSync(`assets/neon-${name}.svg`, render(name, colors));
}
