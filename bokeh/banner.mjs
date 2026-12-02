// node bokeh/banner.mjs <github-user> <out.svg>   (GITHUB_TOKEN required)
// node bokeh/banner.mjs --demo <out.svg>          (synthetic history, no network)
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fetchDays } from './github.mjs';
import { render, STYLE } from './render.mjs';

const demoDays = () =>
	Array.from({ length: 53 }, (_, x) =>
		Array.from({ length: 7 }, (_, y) => ({ row: y, count: (x * 7 + y * 13) % 11 < 6 ? 1 + ((x + y * 3) % 9) : 0 }))
	);

const [a, out = 'dist/banner.svg'] = process.argv.slice(2);
const weeks = a === '--demo' ? demoDays() : await fetchDays(a, process.env.GITHUB_TOKEN);
await mkdir(dirname(out), { recursive: true });
await writeFile(out, render(weeks, STYLE));
console.log(`wrote ${out}`);
