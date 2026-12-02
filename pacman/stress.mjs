// node pacman/stress.mjs [randomRuns]
// Plays many synthetic contribution graphs and reports any run that is not a clean win.
import { simulate, W, H } from './game.mjs';

const rng = (seed) => () => {
	seed = (seed * 1664525 + 1013904223) >>> 0;
	return seed / 2 ** 32;
};

const make = (fn) => Array.from({ length: W }, (_, x) => Array.from({ length: H }, (_, y) => fn(x, y)));
const scenarios = {
	full: make(() => 4),
	checker: make((x, y) => ((x + y) % 2 ? 2 : 0)),
	gradient: make((x) => 1 + Math.floor((x / W) * 3.99)),
	streaks: make((x) => (x % 5 < 3 ? 3 : 0)),
	sparse: make((x, y) => (x % 9 === 0 && y % 3 === 0 ? 4 : 0))
};
const runs = +process.argv[2] || 40;
for (let i = 0; i < runs; i++) {
	const r = rng(i + 1);
	const density = 0.1 + r() * 0.8;
	scenarios[`random${i}`] = make(() => (r() < density ? 1 + Math.floor(r() * 4) : 0));
}

let bad = 0;
let maxTicks = 0;
const started = Date.now();
for (const [name, levels] of Object.entries(scenarios)) {
	const { frames, result } = simulate(levels);
	maxTicks = Math.max(maxTicks, frames.length);
	if (result !== 'won') {
		bad++;
		console.log(name, result, 'after', frames.length);
	}
}
console.log({ scenarios: Object.keys(scenarios).length, notWon: bad, maxTicks, seconds: (Date.now() - started) / 1000 });
process.exit(bad ? 1 : 0);
