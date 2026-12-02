// node pacman/generate.mjs <github-user> <out-dir>   (GITHUB_TOKEN required)
// node pacman/generate.mjs --demo <out-dir>          (synthetic graph, no network)
import { mkdir, writeFile } from 'node:fs/promises';
import { simulate, W, H } from './game.mjs';
import { render } from './render.mjs';

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

const fetchLevels = async (user, token) => {
	const query = `query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{weeks{contributionDays{contributionLevel weekday}}}}}}`;
	const res = await fetch('https://api.github.com/graphql', {
		method: 'POST',
		headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'chomp-graph' },
		body: JSON.stringify({ query, variables: { u: user } })
	});
	const json = await res.json();
	const weeks = json.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
	if (!weeks) throw new Error(`GitHub API error: ${JSON.stringify(json).slice(0, 300)}`);
	const levels = Array.from({ length: W }, () => Array(H).fill(0));
	const offset = Math.max(0, weeks.length - W);
	weeks.slice(offset).forEach((week, x) =>
		week.contributionDays.forEach((d) => (levels[x][d.weekday] = LEVEL[d.contributionLevel] ?? 0))
	);
	return levels;
};

const demoLevels = () =>
	Array.from({ length: W }, (_, x) =>
		Array.from({ length: H }, (_, y) => ((x * 7 + y * 13) % 11 < 6 ? 1 + ((x + y * 3) % 4) : 0))
	);

const [a, b] = process.argv.slice(2);
const demo = a === '--demo';
const outDir = b ?? 'dist';
const levels = demo ? demoLevels() : await fetchLevels(a, process.env.GITHUB_TOKEN);

const game = simulate(levels);
console.log(`result=${game.result} ticks=${game.frames.length}`);
if (game.result !== 'won') throw new Error(`Chomp did not win (${game.result})`);

await mkdir(outDir, { recursive: true });
await writeFile(`${outDir}/pacman-contribution-graph.svg`, render({ levels, frames: game.frames }, 'light'));
await writeFile(`${outDir}/pacman-contribution-graph-dark.svg`, render({ levels, frames: game.frames }, 'dark'));
console.log(`wrote SVGs to ${outDir}`);
