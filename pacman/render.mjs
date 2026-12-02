// Original SVG renderer: "Chomp" the blob and its wisp ghosts, drawn from scratch.
import { W, H } from './game.mjs';

const SIZE = 16;
const PAD_X = 18;
const PAD_Y = 22;
const TICK_SECONDS = 0.14;
const HOLD_TICKS = 24;

export const THEMES = {
	light: {
		bg: '#f4f1e8',
		empty: '#dcd7c8',
		levels: ['#dcd7c8', '#f0b8a8', '#f0b8a8', '#f0b8a8', '#e8a090'],
		pac: '#ffe100',
		ink: '#1a1a2e',
		scared: '#2121de',
		ghosts: ['#ff0000', '#ffb8ff', '#00ffff', '#ffb852']
	},
	dark: {
		bg: '#000000',
		empty: '#1a1a33',
		levels: ['#1a1a33', '#ffb8ae', '#ffb8ae', '#ffb8ae', '#ffb8ae'],
		pac: '#ffff00',
		ink: '#ffffff',
		scared: '#2121de',
		ghosts: ['#ff0000', '#ffb8ff', '#00ffff', '#ffb852']
	}
};

const cx = (x) => PAD_X + x * SIZE + SIZE / 2;
const cy = (y) => PAD_Y + y * SIZE + SIZE / 2;
const fmt = (n) => +n.toFixed(2);

const keyTimes = (n) => Array.from({ length: n }, (_, i) => fmt(i / (n - 1))).join(';');

// Compress a per-frame value list into discrete keyframes that only change when the value does.
const discrete = (attr, values, extra = '', dur) => {
	const times = [];
	const out = [];
	const n = values.length;
	values.forEach((v, i) => {
		if (i === 0 || v !== values[i - 1]) {
			times.push(fmt(i / (n - 1)));
			out.push(v);
		}
	});
	if (times[times.length - 1] !== '1') {
		times.push('1');
		out.push(values[n - 1]);
	}
	return `<animate attributeName="${attr}" calcMode="discrete" dur="${dur}s" repeatCount="indefinite" keyTimes="${times.join(';')}" values="${out.join(';')}" ${extra}/>`;
};

const discreteTransform = (type, values, dur) => {
	const times = [];
	const out = [];
	const n = values.length;
	values.forEach((v, i) => {
		if (i === 0 || v !== values[i - 1]) {
			times.push(fmt(i / (n - 1)));
			out.push(v);
		}
	});
	if (times[times.length - 1] !== '1') {
		times.push('1');
		out.push(values[n - 1]);
	}
	return `<animateTransform attributeName="transform" type="${type}" calcMode="discrete" dur="${dur}s" repeatCount="indefinite" keyTimes="${times.join(';')}" values="${out.join(';')}"/>`;
};

export const render = ({ levels, frames }, themeName) => {
	const t = THEMES[themeName];
	const frameCount = frames.length + HOLD_TICKS;
	const padded = [...frames, ...Array.from({ length: HOLD_TICKS }, () => ({ ...frames[frames.length - 1], events: [] }))];
	const dur = fmt(frameCount * TICK_SECONDS);
	const width = PAD_X * 2 + W * SIZE;
	const height = PAD_Y * 2 + H * SIZE;
	const body = [];

	// Pellets and the tick at which each one is eaten.
	const eatenAt = new Map();
	padded.forEach((f, i) => f.events.forEach((e) => e.type === 'pellet' && eatenAt.set(`${e.x},${e.y}`, i)));
	for (let x = 0; x < W; x++) {
		for (let y = 0; y < H; y++) {
			const level = levels[x]?.[y] ?? 0;
			if (level === 0) {
				body.push(`<circle cx="${cx(x)}" cy="${cy(y)}" r="1.4" fill="${t.empty}"/>`);
				continue;
			}
			const i = eatenAt.get(`${x},${y}`);
			const gone =
				i === undefined
					? ''
					: `<animate attributeName="opacity" calcMode="discrete" dur="${dur}s" repeatCount="indefinite" keyTimes="0;${fmt(i / (frameCount - 1))};1" values="1;0;0"/>`;
			if (level === 4) {
				body.push(
					`<circle cx="${cx(x)}" cy="${cy(y)}" r="5.5" fill="${t.levels[4]}"><animate attributeName="opacity" values="1;0.25;1" dur="0.5s" repeatCount="indefinite"/>${gone}</circle>`
				);
			} else {
				const r = [0, 1.6, 2.2, 2.8][level];
				body.push(`<circle cx="${cx(x)}" cy="${cy(y)}" r="${r}" fill="${t.levels[level]}">${gone}</circle>`);
			}
		}
	}

	// Ghosts.
	const ghostCount = padded[0].ghosts.length;
	for (let g = 0; g < ghostCount; g++) {
		const pos = [];
		const visible = [];
		const scared = [];
		let last = [cx(padded[0].ghosts[g].x), cy(padded[0].ghosts[g].y)];
		padded.forEach((f) => {
			const gh = f.ghosts[g];
			const out = gh.mode === 'out';
			if (out) last = [cx(gh.x), cy(gh.y)];
			pos.push(`${fmt(last[0])} ${fmt(last[1])}`);
			visible.push(out ? 1 : 0);
			scared.push(f.power > 0 ? 1 : 0);
		});
		const color = t.ghosts[g % t.ghosts.length];
		body.push(`<g opacity="0">
	${discrete('opacity', visible, '', dur)}
	<animateTransform attributeName="transform" type="translate" dur="${dur}s" repeatCount="indefinite" keyTimes="${keyTimes(frameCount)}" values="${pos.join(';')}"/>
	<path d="M-6 6V-1A6 6 0 0 1 6 -1V6L3.5 4 1.2 6 -1.2 4 -3.5 6Z" fill="${color}">${discrete('fill', scared.map((v) => (v ? t.scared : color)), '', dur)}</path>
	<g>${discrete('opacity', scared.map((v) => (v ? 0 : 1)), '', dur)}
		<ellipse cx="-2.5" cy="-1.5" rx="2" ry="2.5" fill="#fff"/><ellipse cx="2.5" cy="-1.5" rx="2" ry="2.5" fill="#fff"/>
		<circle cx="-1.6" cy="-1" r="1.1" fill="#2121de"/><circle cx="3.4" cy="-1" r="1.1" fill="#2121de"/>
	</g>
	<g opacity="0">${discrete('opacity', scared.map((v) => (v ? 1 : 0)), '', dur)}
		<rect x="-3.2" y="-2.4" width="2" height="2" fill="#ffb8ae"/><rect x="1.2" y="-2.4" width="2" height="2" fill="#ffb8ae"/>
		<path d="M-3.4 2.4 -1.7 1.2 0 2.4 1.7 1.2 3.4 2.4" fill="none" stroke="#ffb8ae" stroke-width="1"/>
	</g>
</g>`);
	}

	// Chomp.
	const pos = padded.map((f) => `${fmt(cx(f.pac.x))} ${fmt(cy(f.pac.y))}`);
	const angles = padded.map((f) => [0, 90, 180, 270][f.pac.dir]);
	const flips = padded.map((f) => (f.pac.dir === 2 ? '1 -1' : '1 1'));
	body.push(`<g>
	<animateTransform attributeName="transform" type="translate" dur="${dur}s" repeatCount="indefinite" keyTimes="${keyTimes(frameCount)}" values="${pos.join(';')}"/>
	<g>${discreteTransform('rotate', angles, dur)}
		<g>${discreteTransform('scale', flips, dur)}
			<path d="M0 0 L5.32 3.73 A6.5 6.5 0 1 1 5.32 -3.73Z" fill="${t.pac}">
				<animate attributeName="d" dur="0.28s" repeatCount="indefinite" values="M0 0 L5.32 3.73 A6.5 6.5 0 1 1 5.32 -3.73Z;M0 0 L6.49 0.34 A6.5 6.5 0 1 1 6.49 -0.34Z;M0 0 L5.32 3.73 A6.5 6.5 0 1 1 5.32 -3.73Z"/>
			</path>
		</g>
	</g>
</g>`);

	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
<title>Pac-Man eats the contribution graph</title>
<rect width="${width}" height="${height}" rx="10" fill="${t.bg}"/>
${body.join('\n')}
</svg>
`;
};
