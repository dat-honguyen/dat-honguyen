// Original game engine + route planner. Open grid of W x H cells (weeks x weekdays).
// Ghosts are fully deterministic functions of Pac-Man's moves, so the planner can
// simulate them exactly and only choose routes it can prove survivable.

export const W = 53;
export const H = 7;
export const DIRS = [
	[1, 0],
	[0, 1],
	[-1, 0],
	[0, -1]
];
export const GHOST_COUNT = 4;

const POWER_TICKS = 30;
const RESPAWN_TICKS = 24;
const SPAWNS = [
	[W - 1, 0],
	[W - 1, H - 1],
	[W - 8, 3],
	[W - 1, 3]
];
const RELEASE = [6, 16, 28, 40];
const MAX_TICKS = 4000;

const clampX = (x) => Math.max(0, Math.min(W - 1, x));
const clampY = (y) => Math.max(0, Math.min(H - 1, y));
const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;

export const createState = (levels) => {
	const pellets = new Uint8Array(W * H);
	let remaining = 0;
	for (let x = 0; x < W; x++) {
		for (let y = 0; y < H; y++) {
			const level = levels[x]?.[y] ?? 0;
			pellets[x * H + y] = level;
			if (level > 0) remaining++;
		}
	}
	return {
		tick: 0,
		pac: { x: 0, y: 3, dir: 0 },
		pellets,
		remaining,
		power: 0,
		ghosts: SPAWNS.map(([x, y], i) => ({ x, y, dir: 2, mode: 'wait', timer: RELEASE[i] }))
	};
};

export const cloneState = (s) => ({
	tick: s.tick,
	pac: { ...s.pac },
	pellets: s.pellets.slice(),
	remaining: s.remaining,
	power: s.power,
	ghosts: s.ghosts.map((g) => ({ ...g }))
});

const ghostTarget = (s, i) => {
	const { pac, ghosts } = s;
	const g = ghosts[i];
	switch (i) {
		case 0:
			return [pac.x, pac.y];
		case 1:
			return [clampX(pac.x + DIRS[pac.dir][0] * 4), clampY(pac.y + DIRS[pac.dir][1] * 4)];
		case 2: {
			const lead = ghosts[0];
			return [clampX(2 * pac.x - lead.x), clampY(2 * pac.y - lead.y)];
		}
		default:
			return dist2(g.x, g.y, pac.x, pac.y) > 36 ? [pac.x, pac.y] : [0, H - 1];
	}
};

const stepGhost = (s, i) => {
	const g = s.ghosts[i];
	const scared = s.power > 0;
	const [tx, ty] = ghostTarget(s, i);
	let best = -1;
	let bestScore = scared ? -Infinity : Infinity;
	let options = 0;
	for (let d = 0; d < 4; d++) {
		const nx = g.x + DIRS[d][0];
		const ny = g.y + DIRS[d][1];
		if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
		options++;
		if (d === (g.dir + 2) % 4) continue;
		const score = scared ? dist2(nx, ny, s.pac.x, s.pac.y) : dist2(nx, ny, tx, ty);
		if (scared ? score > bestScore : score < bestScore) {
			bestScore = score;
			best = d;
		}
	}
	if (best === -1 && options > 0) best = (g.dir + 2) % 4;
	if (best === -1) return;
	g.dir = best;
	g.x += DIRS[best][0];
	g.y += DIRS[best][1];
};

// Returns true when Pac-Man dies. Eaten events are recorded on `events` if provided.
const collide = (s, events) => {
	for (let i = 0; i < s.ghosts.length; i++) {
		const g = s.ghosts[i];
		if (g.mode !== 'out' || g.x !== s.pac.x || g.y !== s.pac.y) continue;
		if (s.power > 0) {
			g.mode = 'gone';
			g.timer = RESPAWN_TICKS;
			events?.push({ type: 'ghost', ghost: i });
		} else {
			return true;
		}
	}
	return false;
};

// action: 0..3 walk, -1 stay. Returns { dead }.
export const tick = (s, action, events) => {
	s.tick++;
	if (s.power > 0) s.power--;

	if (action >= 0) {
		const nx = s.pac.x + DIRS[action][0];
		const ny = s.pac.y + DIRS[action][1];
		if (nx >= 0 && ny >= 0 && nx < W && ny < H) {
			s.pac.x = nx;
			s.pac.y = ny;
			s.pac.dir = action;
		}
	}
	const cell = s.pac.x * H + s.pac.y;
	if (s.pellets[cell] > 0) {
		if (s.pellets[cell] === 4) s.power = POWER_TICKS;
		s.pellets[cell] = 0;
		s.remaining--;
		events?.push({ type: 'pellet', x: s.pac.x, y: s.pac.y });
	}
	if (collide(s, events)) return { dead: true };

	for (let i = 0; i < s.ghosts.length; i++) {
		const g = s.ghosts[i];
		if (g.mode === 'wait' || g.mode === 'gone') {
			if (--g.timer <= 0) {
				g.mode = 'out';
				g.x = SPAWNS[i][0];
				g.y = SPAWNS[i][1];
				g.dir = 2;
				events?.push({ type: 'spawn', ghost: i });
			}
			continue;
		}
		// Ghosts are slower than Pac-Man: one step every 2 ticks, 3 when scared.
		const period = s.power > 0 ? 3 : 2;
		if ((s.tick + i) % period === 0) stepGhost(s, i);
	}
	return { dead: collide(s, events) };
};

const key = (s) => {
	let k = `${s.pac.x},${s.pac.y},${s.pac.dir},${s.power},${s.tick % 6}`;
	for (const g of s.ghosts) k += `|${g.x},${g.y},${g.dir},${g.mode[0]},${g.timer}`;
	return k;
};

// Can Pac-Man stay alive for `depth` more ticks, whatever he does (he picks, ghosts are deterministic)?
const ACTIONS = [-1, 0, 1, 2, 3];

const survives = (s, depth, failed) => {
	if (depth === 0) return true;
	const k = `${depth}:${key(s)}`;
	if (failed.has(k)) return false;
	for (const dir of ACTIONS) {
		const next = cloneState(s);
		if (tick(next, dir).dead) continue;
		if (survives(next, depth - 1, failed)) return true;
	}
	failed.add(k);
	return false;
};

const SAFE_TAIL = 10;
const MAX_NODES = 60000;

// Shortest provably safe route that eats something and leaves a way out afterwards.
const planToPellet = (root) => {
	let frontier = [{ s: root, path: [] }];
	const seen = new Set([key(root)]);
	const failed = new Set();
	let nodes = 0;

	for (let depth = 1; depth <= 60 && frontier.length; depth++) {
		const next = [];
		let best = null;
		for (const { s, path } of frontier) {
			for (const dir of ACTIONS) {
				if (dir < 0 && s.power === 0 && depth > 1) continue;
				const child = cloneState(s);
				if (tick(child, dir).dead) continue;
				if (++nodes > MAX_NODES) return null;
				const k = key(child);
				if (seen.has(k)) continue;
				seen.add(k);
				const childPath = [...path, dir];
				if (child.remaining < root.remaining) {
					if (child.remaining === 0 || survives(child, SAFE_TAIL, failed)) {
						const level = root.pellets[child.pac.x * H + child.pac.y];
						if (!best || level > best.level) best = { path: childPath, level };
					}
					continue;
				}
				next.push({ s: child, path: childPath });
			}
		}
		if (best) return best.path;
		frontier = next;
	}
	return null;
};

// Fallback: no pellet is safely reachable right now, so buy time with the longest safe line.
const evade = (s) => {
	for (let depth = 14; depth >= 1; depth--) {
		const failed = new Set();
		for (const dir of ACTIONS) {
			const next = cloneState(s);
			if (tick(next, dir).dead) continue;
			if (survives(next, depth - 1, failed)) return dir;
		}
	}
	return null;
};

// levels[x][y] in 0..4. Returns the recorded frames of a full run.
export const simulate = (levels) => {
	const s = createState(levels);
	const frames = [snapshot(s, [])];
	let route = [];
	let result = 'won';

	while (s.remaining > 0) {
		if (s.tick >= MAX_TICKS) {
			result = 'timeout';
			break;
		}
		if (route.length === 0) {
			route = planToPellet(s) ?? [];
			if (route.length === 0) {
				const dir = evade(s);
				if (dir === null) {
					result = 'trapped';
					break;
				}
				route = [dir];
			}
		}
		const events = [];
		const { dead } = tick(s, route.shift(), events);
		frames.push(snapshot(s, events));
		if (dead) {
			result = 'died';
			break;
		}
	}
	return { frames, result };
};

const snapshot = (s, events) => ({
	pac: { ...s.pac },
	power: s.power,
	ghosts: s.ghosts.map((g) => ({ x: g.x, y: g.y, mode: g.mode })),
	events
});
