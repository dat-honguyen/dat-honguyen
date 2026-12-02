// Dark bokeh banner with ice lettering. Each contribution day becomes a light disc at its week/weekday position.
import { NAMES } from './text.mjs';

const W = 1000;
const H = 300;

const PALETTES = {
	ref: ['#f0a040', '#e8962e', '#d69b4c', '#f0a040', '#d62f2e', '#b22f2e', '#60bdbe', '#2aa89a', '#2f9e6a', '#537b86', '#9bb0b4', '#975351'],
	warm: ['#f0a040', '#e8962e', '#ffb347', '#f0a040', '#d62f2e', '#e0583a', '#d69b4c', '#ffcf70', '#b22f2e', '#2aa89a'],
	cool: ['#60bdbe', '#2aa89a', '#4aa3df', '#537b86', '#9bb0b4', '#2f9e6a', '#f0a040', '#7a8fd8', '#d62f2e'],
	refS: ['#f0a040', '#e8962e', '#f2b04a', '#f0a040', '#d62f2e', '#d63a32', '#7fd3e0', '#2fb3a8', '#2f9e6a', '#2fb3a8', '#7fd3e0', '#d63a32'],
	trio: ['#f0a040', '#e8962e', '#f0a040', '#d62f2e', '#2fb3a8', '#e8962e', '#7fd3e0'],
	jewel: ['#e0384a', '#f0a040', '#2aa89a', '#7a5cd0', '#2f9e6a', '#e86aa8', '#4aa3df', '#ffcf70']
};
const GHOSTS = ['#3d5560', '#5b2c2a', '#4a4f5a', '#2f4c44'];
const GHOSTS_S = ['#2a8f6a', '#5b2c2a', '#2a6f8a', '#6b2a2a'];

export const DEFAULTS = {
	seed: 20260,
	palette: 'ref',
	base: '#0f090c',
	washes: 1, // strength of the red/orange background haze
	vignette: 0,
	grain: 0.15,
	grainFreq: 0.95,
	blur: 0.9, // bokeh edge softness
	dens: 1, // share of commit days that become a light
	size: 1,
	ambient: 26,
	ambGhost: 0.45,
	bokehOp: 1,
	drift: 9,
	font: 'regular',
	fill: 0.6, // ice body opacity multiplier
	rim: 0.7,
	rimW: 2,
	rimColors: ['#ffffff', '#bfeaf5', '#ffffff'],
	halo: 0.14,
	shadow: 0, // dark blur behind the letters so they separate from the lights
	spec: 0.8,
	inner: 0.25,
	tint: 0.7,
	refract: 0.85,
	flecks: 90,
	fleckOp: 0.6,
	// review switches
	scrim: 0, // dark patch behind the lettering so lights fade out under it
	rpow: 0, // >0: light size grows with commits^rpow, so small days become dots
	top: 0.25, // share of the busiest active days that always get a light
	sat: false, // saturated disc palette, no dusty greys
	overlap: false, // nudge discs that sit on top of each other
	depth: false, // far/near blur layers
	corners: false, // big blurred decorative corner lights
	bgfix: false, // no dark stripe, tighter orange, real vignette
	calm: false, // shallow, slow, eased fades
	ice2: false // heavier ice tube: gradient rim, inner highlight, frosted refraction
};

// The look we settled on: ice lettering (Medium), light grain, calm lights from the busiest 15% of days.
export const STYLE = {
	font: 'medium',
	ice2: true,
	fill: 1.1,
	rim: 0.95,
	rimW: 2.4,
	tint: 0.8,
	halo: 0.18,
	spec: 1.3,
	inner: 0.35,
	shadow: 0.5,
	flecks: 60,
	grain: 0.09,
	top: 0.15,
	dens: 0.45,
	ambient: 3,
	overlap: true,
	size: 0.9,
	depth: true,
	corners: true
};

export const render = (weeks, options = {}) => {
	const o = { ...DEFAULTS, ...options };
	const COLORS = PALETTES[o.sat && o.palette === 'ref' ? 'refS' : o.palette];
	const GH = o.sat ? GHOSTS_S : GHOSTS;
	let seed = o.seed;
	const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
	const f = (n) => +n.toFixed(1);
	const f2 = (n) => +n.toFixed(2);
	const pick = (a) => a[Math.floor(rand() * a.length)];
	const NAME = NAMES[o.font];

	const bokeh = [];
	const add = (x, y, r, color, op, commit = false, meta = null) => {
		r *= o.size;
		if (o.overlap && commit) {
			for (let tries = 0; tries < 10; tries++) {
				if (!bokeh.some((d) => d.op > 0.5 && Math.hypot(d.x - x, d.y - y) < (r + d.r) * 0.75)) break;
				x += (rand() - 0.5) * 16;
				y += (rand() - 0.5) * 16;
			}
		}
		const far = o.depth && r < 12;
		bokeh.push({ x, y, r, color, op: Math.min(1, op * o.bokehOp * (far ? 0.8 : 1)), dur: (o.calm ? 6 : 3.5) + rand() * (o.calm ? 6 : 5), delay: rand() * 10, commit, meta, layer: !o.depth ? 'mid' : r < 12 ? 'far' : r > 24 ? 'near' : 'mid' });
	};

	for (let i = 0; i < o.ambient; i++) add(rand() * W, rand() * H, 7 + rand() * 16, pick(rand() < o.ambGhost ? GH : COLORS), o.sat ? 0.45 + rand() * 0.35 : 0.3 + rand() * 0.3);
	for (let i = 0; i < 4; i++) add(rand() * W, rand() * H, 24 + rand() * 16, pick(GH), 0.3 + rand() * 0.2);

	const max = Math.max(1, ...weeks.flat().map((d) => d.count));
	const colW = (W - 60) / weeks.length;
	// The busiest quarter of active days always gets a light; the rest are thinned so it still looks like bokeh.
	const counts = weeks.flat().map((d) => d.count).filter((c) => c > 0).sort((p, q) => p - q);
	const always = counts[Math.min(counts.length - 1, Math.floor(counts.length * (1 - o.top)))] ?? Infinity;
	weeks.forEach((week, x) =>
		week.forEach(({ row, count }) => {
			if (count === 0) return;
			const t = Math.sqrt(count / max);
			if (count < always && rand() > (0.3 + t * 0.55) * o.dens) return;
			add(30 + x * colW + colW / 2 + (rand() - 0.5) * colW * 0.5, 36 + row * 38 + (rand() - 0.5) * 12, o.rpow ? 5 + t ** o.rpow * 28 + rand() * 4 : 8 + t * 22 + rand() * 7, pick(COLORS), 0.7 + t * 0.25, true, { week: x, row, count });
		})
	);
	if (o.onLights) o.onLights(bokeh);
	bokeh.sort((p, q) => q.r - p.r);

	const spline = o.calm ? ' calcMode="spline" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1"' : '';
	const lo = o.calm ? 0.7 : 0.4;
	const disc = (d, animated) => {
		const { x, y, r, color, op, dur, delay } = d;
		const dx = f((rand() - 0.5) * o.drift);
		const dy = f((rand() - 0.5) * o.drift);
		const anim = animated
			? `<animate attributeName="opacity" values="${f2(op)};${f2(op * lo)};${f2(op)}" dur="${f(dur)}s" begin="-${f(delay)}s" repeatCount="indefinite"${spline}/><animateTransform attributeName="transform" type="translate" values="0 0;${dx} ${dy};0 0" dur="${f(dur * 2.2)}s" begin="-${f(delay)}s" repeatCount="indefinite"${spline}/>`
			: '';
		return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${color}" opacity="${f2(op)}">${anim}</circle>`;
	};
	const layer = (name, animated) => bokeh.filter((d) => d.layer === name).map((d) => disc(d, animated)).join('');
	const discs = `<g filter="url(#blur-far)">${layer('far', true)}</g><g filter="url(#soft)">${layer('mid', true)}</g><g filter="url(#blur-near)">${layer('near', true)}</g>`;
	const staticDiscs = o.ice2 ? bokeh.map((d) => disc(d, false)).join('') : '';
	const cornerDiscs = o.corners
		? [[60, 40, 70, '#f0a040'], [950, 35, 65, '#d62f2e'], [945, 272, 75, '#f0a040'], [55, 270, 60, '#2aa89a']].map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".35"/>`).join('')
		: '';

	const flecks = Array.from({ length: o.flecks }, () => {
		const x = 165 + rand() * 670;
		const y = 88 + rand() * 125;
		return `<circle cx="${f(x)}" cy="${f(y)}" r="${f2(0.5 + rand() * 0.9)}" fill="#fff" opacity="${f2((0.45 + rand() * 0.5) * o.fleckOp)}"/>`;
	}).join('');

	const w = o.washes;
	const A = (n) => f2(Math.min(1, n * w));
	const [r0, r1, r2] = o.rimColors;

	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Dat Ho">
<defs>
	<radialGradient id="g-red" cx="14%" cy="12%" r="48%"><stop offset="0" stop-color="#6a2424" stop-opacity="${A(1)}"/><stop offset="1" stop-color="#6a2424" stop-opacity="0"/></radialGradient>
	<radialGradient id="g-red2" cx="88%" cy="0%" r="42%"><stop offset="0" stop-color="#8a2626" stop-opacity="${A(0.9)}"/><stop offset="1" stop-color="#8a2626" stop-opacity="0"/></radialGradient>
	<radialGradient id="g-orange" cx="96%" cy="100%" r="${o.bgfix ? 38 : 50}%"><stop offset="0" stop-color="${o.bgfix ? '#c2611a' : '#b3601c'}" stop-opacity="${A(1)}"/><stop offset="1" stop-color="#b3601c" stop-opacity="0"/></radialGradient>
	<radialGradient id="g-orange2" cx="4%" cy="102%" r="40%"><stop offset="0" stop-color="#8a4a18" stop-opacity="${A(0.85)}"/><stop offset="1" stop-color="#8a4a18" stop-opacity="0"/></radialGradient>
	<radialGradient id="g-teal" cx="38%" cy="95%" r="35%"><stop offset="0" stop-color="#2f4c44" stop-opacity="${A(0.7)}"/><stop offset="1" stop-color="#2f4c44" stop-opacity="0"/></radialGradient>
	<radialGradient id="vig" cx="50%" cy="50%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${o.bgfix ? Math.max(o.vignette, 0.45) : o.vignette}"/></radialGradient>
	<linearGradient id="tint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6fd0ee" stop-opacity="${f2(0.55 * o.tint)}"/><stop offset=".45" stop-color="#fff" stop-opacity="${f2(0.08 * o.tint)}"/><stop offset=".8" stop-color="#e9ffe9" stop-opacity="${f2(0.18 * o.tint)}"/><stop offset="1" stop-color="#ff9fd6" stop-opacity="${f2(0.6 * o.tint)}"/></linearGradient>
	<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.ice2 ? '#d8f2fb' : '#e6f8ff'}" stop-opacity="${f2((o.ice2 ? 0.3 : 0.5) * o.fill)}"/><stop offset=".5" stop-color="${o.ice2 ? '#d8f2fb' : '#9fd0e0'}" stop-opacity="${f2((o.ice2 ? 0.14 : 0.1) * o.fill)}"/><stop offset="1" stop-color="${o.ice2 ? '#d8f2fb' : '#f2fdff'}" stop-opacity="${f2((o.ice2 ? 0.26 : 0.4) * o.fill)}"/></linearGradient>
	<linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${r0}"/><stop offset=".5" stop-color="${r1}"/><stop offset="1" stop-color="${r2}"/></linearGradient>
	<filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${o.blur}"/></filter>
	<filter id="blur-far" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${o.depth ? 1.8 : o.blur}"/></filter>
	<filter id="blur-near" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${o.depth ? 0.6 : o.blur}"/></filter>
	<filter id="blur-corner" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="10"/></filter>
	<filter id="blur-ice" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3"/></filter>
	<filter id="hi" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.5"/></filter>
	<radialGradient id="g-mid" cx="50%" cy="50%" r="45%"><stop offset="0" stop-color="#1a0d10" stop-opacity=".6"/><stop offset="1" stop-color="#1a0d10" stop-opacity="0"/></radialGradient>
	<linearGradient id="rimd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/></linearGradient>
	<filter id="refract" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.6"/></filter>
	<filter id="inner" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3.5"/></filter>
	<filter id="halo" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
	<filter id="bevel" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
		<feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="a"/>
		<feSpecularLighting in="a" surfaceScale="${o.ice2 ? 4 : 8}" specularConstant="${o.spec}" specularExponent="${o.ice2 ? 35 : 26}" lighting-color="#eafcff" result="spec"><fePointLight x="${o.ice2 ? 200 : 330}" y="${o.ice2 ? -150 : -70}" z="${o.ice2 ? 250 : 150}"/></feSpecularLighting>
		<feComposite in="spec" in2="SourceAlpha" operator="in" result="hi"/>
		<feComposite in="SourceGraphic" in2="hi" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/>
	</filter>
	<filter id="iso" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
		<feTurbulence type="fractalNoise" baseFrequency="${o.grainFreq}" numOctaves="2" seed="7" stitchTiles="stitch"/>
		<feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3 0 0 0 -1.5"/>
	</filter>
	<radialGradient id="scrim" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#0a0508" stop-opacity="${o.scrim}"/><stop offset=".6" stop-color="#0a0508" stop-opacity="${f2(o.scrim * 0.7)}"/><stop offset="1" stop-color="#0a0508" stop-opacity="0"/></radialGradient>
	<clipPath id="card"><rect width="${W}" height="${H}" rx="22"/></clipPath>
	<clipPath id="letters"><path d="${NAME}"/></clipPath>
</defs>
<g clip-path="url(#card)">
<rect width="${W}" height="${H}" fill="${o.base}"/>
<rect width="${W}" height="${H}" fill="url(#g-red)"/><rect width="${W}" height="${H}" fill="url(#g-red2)"/>
<rect width="${W}" height="${H}" fill="url(#g-orange)"/><rect width="${W}" height="${H}" fill="url(#g-orange2)"/><rect width="${W}" height="${H}" fill="url(#g-teal)"/>${o.bgfix ? `<rect width="${W}" height="${H}" fill="url(#g-mid)"/>` : ''}
<g filter="url(#blur-corner)">${cornerDiscs}</g>
<g id="discs">${discs}</g>
${o.scrim ? `<ellipse cx="500" cy="150" rx="400" ry="125" fill="url(#scrim)"/>` : ''}
<rect width="${W}" height="${H}" fill="url(#vig)"/>
<rect width="${W}" height="${H}" filter="url(#iso)" opacity="${o.grain}"/>

<path d="${NAME}" fill="#000" opacity="${o.shadow}" filter="url(#halo)"/>
<path d="${NAME}" fill="#cfeaf4" opacity="${o.halo}" filter="url(#halo)"/>
<path d="${NAME}" fill="url(#ice)" stroke="url(#ice)" stroke-width="${o.ice2 ? 8 : 5}" stroke-linejoin="round" filter="url(#bevel)"/>
<g clip-path="url(#letters)">
	${o.ice2 ? `<g transform="translate(-6 5)" opacity=".6" filter="url(#blur-ice)" style="mix-blend-mode:screen">${staticDiscs}</g>` : `<use href="#discs" transform="translate(-6 5)" opacity="${o.refract}" filter="url(#refract)" style="mix-blend-mode:screen"/>`}
	<rect width="${W}" height="${H}" fill="url(#tint)" style="mix-blend-mode:screen"/>
	<path d="${NAME}" fill="none" stroke="#e8fbff" stroke-width="7" opacity="${o.inner}" filter="url(#inner)"/>
	${o.ice2 ? `<path d="${NAME}" fill="none" stroke="#fff" stroke-width="4" opacity=".5" transform="translate(-1.5 -1.5)" filter="url(#hi)"/>` : ''}
	${flecks}
</g>
<path d="${NAME}" fill="none" stroke="url(#${o.ice2 ? 'rimd' : 'rim'})" stroke-width="${o.ice2 ? 3 : o.rimW}" stroke-linejoin="round" opacity="${o.ice2 ? 1 : o.rim}"/>
</g>
</svg>
`;
};
