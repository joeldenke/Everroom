// Everroom's hero: a fox host at the café table by the night window, a game between two mugs and a free chair
// waiting. Hand-written SVG in the grainy gouache technique (skill illustration-grainy-gouache), in Everroom's
// palette (docs/brand.md). No image models.
//
//   node art/hero.mjs            # writes docs/art/hero.svg
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as G from '../.claude/skills/illustration-grainy-gouache/scripts/gouache.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '..', 'docs', 'art', 'hero.svg');
const p = 'er-';
const { f, tube, smooth, eye, grained, use } = G;
const CREAM = G.CREAM;

// Everroom's card: moss instead of the skill's pink; the pool is a darker moss
const BG = '#4F6B45';
const lin = (id, stops, [x1, y1, x2, y2] = [0, 0, 0, 1]) =>
	`<linearGradient id="${p}${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const rad = (id, stops, cx = 0.44, cy = 0.32, r = 0.75) =>
	`<radialGradient id="${p}${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;

const extraDefs = [
	rad('gFox', [
		[0, '#FF6A30'],
		[0.5, '#F45218'],
		[0.82, '#D23E0E'],
		[1, '#9C2406'],
	]),
	rad(
		'gFoxBody',
		[
			[0, '#F45218'],
			[0.6, '#D23E0E'],
			[1, '#8A2006'],
		],
		0.45,
		0.25,
		0.8,
	),
	lin('gNight', [
		[0, '#0B1410'],
		[0.65, '#18281F'],
		[1, '#24382C'],
	]),
	lin('gPines', [
		[0, '#132219'],
		[1, '#08110C'],
	]),
	lin('gPaw', [
		[0, '#6A3418'],
		[1, '#32150A'],
	]),
	lin('gWoodFrame', [
		[0, '#B98A66'],
		[0.5, '#8A5A3B'],
		[1, '#6B4329'],
	]),
	lin(
		'gWoodFrameH',
		[
			[0, '#6B4329'],
			[0.2, '#8A5A3B'],
			[0.5, '#B98A66'],
			[0.8, '#8A5A3B'],
			[1, '#5A3823'],
		],
		[0, 0, 1, 0],
	),
	lin('gTableTop', [
		[0, '#C9925E'],
		[1, '#A26E45'],
	]),
	lin('gTableFront', [
		[0, '#7A4A2C'],
		[0.5, '#5E3820'],
		[1, '#3E2414'],
	]),
	lin(
		'gLeg',
		[
			[0, '#3E2414'],
			[0.3, '#6B4329'],
			[0.55, '#8A5A3B'],
			[1, '#3E2414'],
		],
		[0, 0, 1, 0],
	),
	lin('gPetal', [
		[0, '#DE92B8'],
		[0.55, '#B04A7F'],
		[1, '#8E3566'],
	]),
	lin('gPetalLow', [
		[0, '#A7447A'],
		[1, '#7F2D5B'],
	]),
	lin(
		'gPetalSide',
		[
			[0, '#93396B'],
			[0.5, '#B04A7F'],
			[1, '#CF76A4'],
		],
		[0, 1, 0, 0],
	),
	lin(
		'gPot',
		[
			[0, '#6B3A22'],
			[0.25, '#A8603A'],
			[0.5, '#C97A4C'],
			[0.8, '#A8603A'],
			[1, '#5E321C'],
		],
		[0, 0, 1, 0],
	),
	lin(
		'gMugMoss',
		[
			[0, '#2E4229'],
			[0.22, '#46623D'],
			[0.45, '#6E8C60'],
			[0.75, '#46623D'],
			[1, '#26371F'],
		],
		[0, 0, 1, 0],
	),
	lin(
		'gMugOrchid',
		[
			[0, '#6E2347'],
			[0.22, '#A23F72'],
			[0.45, '#C8679A'],
			[0.75, '#A23F72'],
			[1, '#5E1C3C'],
		],
		[0, 0, 1, 0],
	),
	lin('gLamp', [
		[0, '#3A2E31'],
		[1, '#0D0809'],
	]),
	lin('gCone', [
		[0, '#FFF6DE', 0.7],
		[1, '#FFF6DE', 0.08],
	]),
	lin('gBoard', [
		[0, '#E9D9B8'],
		[1, '#CDB894'],
	]),
	`<pattern id="${p}pKnitE" patternUnits="userSpaceOnUse" width="7" height="6"><rect width="7" height="6" fill="#B04A7F"/><path d="M1.2 1.2 L3.5 4.4 L5.8 1.2" fill="none" stroke="#8C3463" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"/></pattern>`,
	`<pattern id="${p}pKnitDE" patternUnits="userSpaceOnUse" width="7" height="6"><rect width="7" height="6" fill="#963B6B"/><path d="M1.2 1.2 L3.5 4.4 L5.8 1.2" fill="none" stroke="#742A51" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"/></pattern>`,
	`<pattern id="${p}pRibE" patternUnits="userSpaceOnUse" width="3.2" height="10"><rect width="3.2" height="10" fill="#A3446F"/><rect x="2.2" width="1" height="10" fill="#742A51"/></pattern>`,
	`<clipPath id="${p}pane"><path d="M158 206 V112 A82 82 0 0 1 322 112 V206 Z"/></clipPath>`,
	`<clipPath id="${p}torso"><path d="${tube(
		[
			[206, 262],
			[206, 226],
			[206, 196],
		],
		[92, 90, 74],
	)}"/></clipPath>`,
	`<clipPath id="${p}aboveTable"><rect x="0" y="0" width="480" height="262"/></clipPath>`,
].join('\n');

// ---------- the window, the room's dark plane ----------
const pines = [
	[168, 206, 34],
	[190, 206, 52],
	[214, 206, 40],
	[262, 206, 46],
	[288, 206, 60],
	[312, 206, 38],
]
	.map(
		([x, y, h]) =>
			`<path d="M${x} ${y - h} L${x - h * 0.22} ${y - h * 0.55} L${x - h * 0.12} ${y - h * 0.55} L${x - h * 0.32} ${y - h * 0.15} L${x - h * 0.18} ${y - h * 0.15} L${x - h * 0.38} ${y} L${x + h * 0.38} ${y} L${x + h * 0.18} ${y - h * 0.15} L${x + h * 0.32} ${y - h * 0.15} L${x + h * 0.12} ${y - h * 0.55} L${x + h * 0.22} ${y - h * 0.55} Z"/>`,
	)
	.join('');
const rr = G.rng(11);
const windowPane = `<g clip-path="url(#${p}pane)">
<rect x="150" y="20" width="180" height="200" fill="url(#${p}gNight)"/>
<g fill="${CREAM}">${Array.from({ length: 26 }, () => `<circle cx="${f(160 + rr() * 160)}" cy="${f(40 + rr() * 110)}" r="${f(0.5 + rr() * 0.9)}" opacity="${f(0.4 + rr() * 0.6)}"/>`).join('')}</g>
<path d="M291 62 A16 16 0 1 0 306 86 A13 13 0 1 1 291 62 Z" fill="${CREAM}"/>
<path d="M150 190 C190 178 230 186 260 180 C290 174 310 182 330 178 V210 H150 Z" fill="#1C2E23"/>
<g fill="url(#${p}gPines)">${pines}</g>
</g>`;
const frame = `${grained(
	p,
	`<path d="M148 208 V112 A92 92 0 0 1 332 112 V208 H322 V112 A82 82 0 0 0 158 112 V208 Z" fill="url(#${p}gWoodFrame)"/>
<rect x="236" y="30" width="8" height="178" fill="url(#${p}gWoodFrameH)"/>
<rect x="158" y="128" width="164" height="7" fill="url(#${p}gWoodFrame)"/>`,
	'grainL',
)}
${grained(p, `<path d="M138 206 H342 C345 206 346 209 346 212 V216 H134 V212 C134 209 135 206 138 206 Z" fill="url(#${p}gTableTop)"/><rect x="134" y="216" width="212" height="6" fill="url(#${p}gTableFront)"/>`, 'grainL')}`;

// ---------- the lamp ----------
const lamp = `<path d="M372 0 V54" stroke="#0D0809" stroke-width="1.4"/>
<path d="M350 92 L394 92 L436 236 L308 236 Z" fill="url(#${p}gCone)" filter="url(#${p}speck)" opacity="0.5"/>
${grained(p, `<path d="M366 54 H378 L380 62 C392 66 398 78 400 92 H344 C346 78 352 66 364 62 Z" fill="url(#${p}gLamp)"/>`)}
<ellipse cx="372" cy="92" rx="22" ry="3.2" fill="#F2C46D"/><ellipse cx="372" cy="93" rx="9" ry="2.2" fill="#FFF3D6"/>`;

// ---------- the free chair (behind the table, right) ----------
const chair = grained(
	p,
	`<rect x="322" y="150" width="9" height="104" rx="3" fill="url(#${p}gLeg)"/><rect x="384" y="150" width="9" height="104" rx="3" fill="url(#${p}gLeg)"/>
<path d="M318 150 C330 140 386 140 398 150 L398 162 C386 154 330 154 318 162 Z" fill="url(#${p}gWoodFrame)"/>
<rect x="330" y="176" width="56" height="7" rx="3" fill="url(#${p}gWoodFrame)"/><rect x="330" y="198" width="56" height="7" rx="3" fill="url(#${p}gWoodFrame)"/>
<path d="M326 156 C340 152 376 152 390 156 L390 160 C376 157 340 157 326 160 Z" fill="#3E2414" opacity="0.5"/>`,
);

// ---------- the fox ----------
const fx = 206; // body centre
const torso = grained(
	p,
	`<path d="${tube(
		[
			[fx, 262],
			[fx, 226],
			[fx, 196],
		],
		[92, 90, 74],
	)}" fill="url(#${p}pKnitDE)"/>
<g clip-path="url(#${p}torso)"><ellipse cx="${fx}" cy="206" rx="40" ry="26" fill="#4A0F2A" opacity="0.28"/></g>
<path d="M${fx - 30} 196 C${fx - 18} 206 ${fx + 18} 206 ${fx + 30} 196 C${fx + 24} 190 ${fx - 24} 190 ${fx - 30} 196 Z" fill="url(#${p}pRibE)"/>`,
);
// arms in knit sleeves reaching to the mug
const armL = [
	[fx - 34, 212],
	[fx - 36, 238],
	[fx - 14, 250],
];
const armR = [
	[fx + 34, 212],
	[fx + 40, 236],
	[fx + 26, 248],
];
const sleeves = grained(
	p,
	`<path d="${tube(armL, [24, 22, 18], { cap1: false })}" fill="url(#${p}pKnitE)"/><path d="${tube(armR, [24, 22, 18], { cap1: false })}" fill="url(#${p}pKnitE)"/>
<path d="${tube(
		[
			[fx - 16, 249],
			[fx - 12, 251],
		],
		[19, 18],
		{ cap0: false, cap1: false },
	)}" fill="url(#${p}pRibE)"/><path d="${tube(
		[
			[fx + 25, 248],
			[fx + 21, 250],
		],
		[19, 18],
		{ cap0: false, cap1: false },
	)}" fill="url(#${p}pRibE)"/>`,
);

// the mug in both paws, sitting on the table
const mx = fx + 6,
	mTop = 226,
	mBot = 256;
const mug = grained(
	p,
	`<path d="M${mx - 13} ${mTop} V${mBot - 3} C${mx - 13} ${mBot} ${mx - 9} ${mBot + 1} ${mx} ${mBot + 1} C${mx + 9} ${mBot + 1} ${mx + 13} ${mBot} ${mx + 13} ${mBot - 3} V${mTop} Z" fill="url(#${p}gMugMoss)"/>
<ellipse cx="${mx}" cy="${mTop}" rx="13" ry="3.4" fill="#7F9C72"/><ellipse cx="${mx}" cy="${mTop + 0.6}" rx="10.6" ry="2.4" fill="#3A2214"/>`,
);
const finger = (x, y, ang, len = 6.4) => {
	const a = (ang * Math.PI) / 180;
	return `<path d="${tube(
		[
			[x, y],
			[x + Math.cos(a) * len, y + Math.sin(a) * len],
		],
		[4.6, 4.2],
	)}" fill="url(#${p}gPaw)"/>`;
};
const paws =
	grained(
		p,
		`<path d="${tube(
			[
				[fx - 12, 251],
				[fx - 6, 247],
			],
			[15, 12],
			{ cap0: false },
		)}" fill="url(#${p}gPaw)"/>
${finger(fx - 4, 238, 12)}${finger(fx - 4, 243, 8)}${finger(fx - 4, 248, 4)}
<path d="${tube(
			[
				[fx + 22, 250],
				[fx + 17, 246],
			],
			[15, 12],
			{ cap0: false },
		)}" fill="url(#${p}gPaw)"/>
${finger(fx + 16, 239, 170)}${finger(fx + 16, 244, 174)}${finger(fx + 16, 249, 178)}`,
	) +
	`<path d="M${fx - 3.5} 240.6 h4 M${fx - 3.5} 245.5 h4 M${fx + 14.5} 241.6 h-4 M${fx + 14.5} 246.5 h-4" stroke="#1A0A04" stroke-width="0.7" stroke-linecap="round"/>`;

// head: tilted toward the game and the free chair
const hx = fx,
	hy = 150;
const headPath = `M${hx - 46} ${hy - 6} C${hx - 46} ${hy - 30} ${hx - 26} ${hy - 44} ${hx} ${hy - 44} C${hx + 26} ${hy - 44} ${hx + 46} ${hy - 30} ${hx + 46} ${hy - 6} C${hx + 46} ${hy + 14} ${hx + 38} ${hy + 24} ${hx + 26} ${hy + 32} C${hx + 16} ${hy + 40} ${hx + 6} ${hy + 46} ${hx} ${hy + 46} C${hx - 6} ${hy + 46} ${hx - 16} ${hy + 40} ${hx - 26} ${hy + 32} C${hx - 38} ${hy + 24} ${hx - 46} ${hy + 14} ${hx - 46} ${hy - 6} Z`;
const ear = (sx) => {
	const bx = hx + sx * 30,
		tx = hx + sx * 40;
	return `M${bx - sx * 18} ${hy - 32} C${bx - sx * 8} ${hy - 58} ${tx - sx * 2} ${hy - 76} ${tx + sx * 4} ${hy - 82} C${tx + sx * 10} ${hy - 66} ${tx + sx * 12} ${hy - 44} ${bx + sx * 14} ${hy - 22} Z`;
};
const earInner = (sx) => {
	const bx = hx + sx * 30,
		tx = hx + sx * 40;
	return `M${bx - sx * 10} ${hy - 34} C${bx - sx * 4} ${hy - 52} ${tx} ${hy - 66} ${tx + sx * 3} ${hy - 70} C${tx + sx * 7} ${hy - 58} ${tx + sx * 7} ${hy - 44} ${bx + sx * 8} ${hy - 28} Z`;
};
const head = `<g transform="rotate(6 ${hx} ${hy + 40})">
<clipPath id="${p}earTipL"><rect x="${hx - 60}" y="${hy - 90}" width="60" height="26"/></clipPath>
<clipPath id="${p}earTipR"><rect x="${hx}" y="${hy - 90}" width="60" height="26"/></clipPath>
<clipPath id="${p}head"><path d="${headPath}"/></clipPath>
${grained(
	p,
	`<path d="${ear(-1)}" fill="url(#${p}gFox)"/><path d="${ear(1)}" fill="url(#${p}gFox)"/>
<path d="${earInner(-1)}" fill="#5A2408"/><path d="${earInner(1)}" fill="#5A2408"/>
<g clip-path="url(#${p}earTipL)"><path d="${ear(-1)}" fill="url(#${p}gBlack)"/></g><g clip-path="url(#${p}earTipR)"><path d="${ear(1)}" fill="url(#${p}gBlack)"/></g>
<path d="${headPath}" fill="url(#${p}gFox)"/>
<g clip-path="url(#${p}head)"><rect x="${hx - 50}" y="${hy - 48}" width="100" height="16" fill="#7A2006" opacity="0.3"/></g>
<path d="M${hx - 40} ${hy + 4} C${hx - 30} ${hy - 2} ${hx - 14} ${hy + 6} ${hx} ${hy + 10} C${hx + 14} ${hy + 6} ${hx + 30} ${hy - 2} ${hx + 40} ${hy + 4} C${hx + 36} ${hy + 22} ${hx + 18} ${hy + 44} ${hx} ${hy + 46} C${hx - 18} ${hy + 44} ${hx - 36} ${hy + 22} ${hx - 40} ${hy + 4} Z" fill="#C9A27C" opacity="0.55" transform="translate(0 1.6)"/>
<path d="M${hx - 40} ${hy + 4} C${hx - 30} ${hy - 2} ${hx - 14} ${hy + 6} ${hx} ${hy + 10} C${hx + 14} ${hy + 6} ${hx + 30} ${hy - 2} ${hx + 40} ${hy + 4} C${hx + 36} ${hy + 22} ${hx + 18} ${hy + 44} ${hx} ${hy + 46} C${hx - 18} ${hy + 44} ${hx - 36} ${hy + 22} ${hx - 40} ${hy + 4} Z" fill="url(#${p}gCream)"/>`,
)}
${eye(p, hx - 16, hy - 6, 11, [1, 0.35])}${eye(p, hx + 17, hy - 6, 10.6, [1, 0.35])}
${G.blush(hx - 30, hy + 10, 5.6, 3)}${G.blush(hx + 30, hy + 10, 5.2, 2.8)}
<path d="M${hx - 7} ${hy + 14} C${hx - 7} ${hy + 11} ${hx + 7} ${hy + 11} ${hx + 7} ${hy + 14} C${hx + 7} ${hy + 18} ${hx + 2} ${hy + 22} ${hx} ${hy + 22} C${hx - 2} ${hy + 22} ${hx - 7} ${hy + 18} ${hx - 7} ${hy + 14} Z" fill="#0D0809"/>
<ellipse cx="${hx - 2}" cy="${hy + 13.6}" rx="2.6" ry="1.2" fill="#6A5A5C"/>
<path d="M${hx} ${hy + 22} V${hy + 25} M${hx - 6} ${hy + 25} C${hx - 4} ${hy + 28} ${hx - 1} ${hy + 28} ${hx} ${hy + 25} C${hx + 1} ${hy + 28} ${hx + 4} ${hy + 28} ${hx + 6} ${hy + 25}" fill="none" stroke="#120A0B" stroke-width="1.1" stroke-linecap="round"/>
<path d="M${hx - 12} ${hy + 18} C${hx - 28} ${hy + 15} ${hx - 44} ${hy + 15} ${hx - 60} ${hy + 18} M${hx - 12} ${hy + 22} C${hx - 28} ${hy + 22} ${hx - 42} ${hy + 25} ${hx - 56} ${hy + 30} M${hx + 12} ${hy + 18} C${hx + 28} ${hy + 15} ${hx + 44} ${hy + 15} ${hx + 60} ${hy + 18} M${hx + 12} ${hy + 22} C${hx + 28} ${hy + 22} ${hx + 42} ${hy + 25} ${hx + 56} ${hy + 30}" fill="none" stroke="#1A0E0F" stroke-width="0.8" stroke-linecap="round" opacity="0.85"/>
</g>`;

// ---------- the table, the game, the second mug, the orchid ----------
const table =
	grained(
		p,
		`<path d="M78 254 H402 C406 254 407 257 407 260 V264 H73 V260 C73 257 74 254 78 254 Z" fill="url(#${p}gTableTop)"/>
<rect x="73" y="264" width="334" height="16" fill="url(#${p}gTableFront)"/><rect x="73" y="264" width="334" height="16" fill="url(#${p}gEnds)"/>
<rect x="88" y="280" width="13" height="34" fill="url(#${p}gLeg)"/><rect x="379" y="280" width="13" height="34" fill="url(#${p}gLeg)"/>`,
		'grainL',
	) + `<path d="M74 254.6 H406" stroke="#E2B88A" stroke-width="0.9" stroke-linecap="round"/>`;
// a little board game of our own: a round board with paths and pieces
const board =
	grained(
		p,
		`<ellipse cx="282" cy="254" rx="34" ry="7.5" fill="url(#${p}gBoard)"/><ellipse cx="282" cy="255.6" rx="34" ry="7.5" fill="#7A4A2C" opacity="0.35"/><ellipse cx="282" cy="254" rx="34" ry="7.5" fill="url(#${p}gBoard)"/>`,
		'grainL',
	) +
	`<ellipse cx="282" cy="254" rx="24" ry="5" fill="none" stroke="#8A5A3B" stroke-width="0.9"/><ellipse cx="282" cy="254" rx="12" ry="2.6" fill="none" stroke="#8A5A3B" stroke-width="0.9"/>` +
	grained(
		p,
		[
			[266, 252, '#B04A7F'],
			[274, 256.5, '#B04A7F'],
			[296, 251.5, '#4F6B45'],
			[300, 256, '#4F6B45'],
			[286, 253, '#F2C46D'],
		]
			.map(
				([x, y, c]) =>
					`<path d="M${x - 2.6} ${y} C${x - 2.6} ${y - 5} ${x - 1} ${y - 6.6} ${x} ${y - 7.4} C${x + 1} ${y - 6.6} ${x + 2.6} ${y - 5} ${x + 2.6} ${y} Z" fill="${c}"/><circle cx="${x}" cy="${y - 7.6}" r="2" fill="${c}"/>`,
			)
			.join(''),
	);
const mug2x = 352;
const mug2 =
	grained(
		p,
		`<path d="M${mug2x - 12} 234 V251 C${mug2x - 12} 254 ${mug2x - 8} 255 ${mug2x} 255 C${mug2x + 8} 255 ${mug2x + 12} 254 ${mug2x + 12} 251 V234 Z" fill="url(#${p}gMugOrchid)"/>
<path d="M${mug2x + 11} 238 C${mug2x + 21} 237 ${mug2x + 21} 250 ${mug2x + 11} 249" fill="none" stroke="#8C3463" stroke-width="3.2"/>
<ellipse cx="${mug2x}" cy="234" rx="12" ry="3.2" fill="#D47FA8"/><ellipse cx="${mug2x}" cy="234.6" rx="9.8" ry="2.2" fill="#3A2214"/>`,
	) + `<path d="M${mug2x - 3} 246 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0" fill="none" stroke="${CREAM}" stroke-width="1"/>`;
const steam = (x, y) =>
	`<path d="${smooth([
		[x, y],
		[x - 4, y - 8],
		[x + 2, y - 16],
		[x - 3, y - 26],
	])}" fill="none" stroke="${CREAM}" stroke-width="1.25" stroke-linecap="round" opacity="0.85"/>`;
const contacts = `<g fill="#3E2414" opacity="0.38"><ellipse cx="${mug2x}" cy="255.6" rx="13" ry="1.8"/><ellipse cx="${mx}" cy="257" rx="14" ry="1.8"/></g>`;

// ---------- the orchid in the window ----------
// The mark's bloom (docs/art/mark.svg): three pointed sepals, two broad petals, a linen lip and a lamplight column.
// It always stands on the sill (docs/brand.md), in front of the frame and behind everyone in the room.
const SEPAL = 'M0 0C-5.6-5-6.4-16 0-23C6.4-16 5.600-5 0 0Z';
const PETAL = 'M0 0C-11.5-3.5-13.5-18.5 0-21C13.5-18.5 11.500-3.500 0 0Z';
const bloom = (
	x,
	y,
	s,
	rot,
) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${s})" stroke="#7C2C58" stroke-width="${f(0.5 / s)}" stroke-linejoin="round">
<path d="${SEPAL}" fill="url(#${p}gPetal)"/><path d="${SEPAL}" transform="rotate(126)" fill="url(#${p}gPetalLow)"/><path d="${SEPAL}" transform="rotate(-126)" fill="url(#${p}gPetalLow)"/>
<path d="${PETAL}" transform="rotate(74)" fill="url(#${p}gPetalSide)"/><path d="${PETAL}" transform="rotate(-74)" fill="url(#${p}gPetalSide)"/>
<path d="M0-1C-3.6 0-4.6 5.400-2 8.600C-1.1 7.200 1.100 7.200 2 8.600C4.600 5.400 3.600 0 0-1Z" fill="${CREAM}" stroke="none"/><circle cy="-1.2" r="2.300" fill="#F2C46D" stroke-width="${f(0.8 / s)}"/></g>`;
const ox = 290; // the pot's centre on the sill (y 206)
const orchid =
	`<ellipse cx="${ox}" cy="206.4" rx="15" ry="1.6" fill="#3E2414" opacity="0.4"/>` +
	grained(
		p,
		`<path d="M${ox - 10} 191 L${ox + 10} 191 L${ox + 7.5} 206 L${ox - 7.5} 206 Z" fill="url(#${p}gPot)"/><rect x="${ox - 12}" y="187" width="24" height="5" rx="1.6" fill="url(#${p}gPot)"/>
<path d="M${ox} 188 C${ox - 9} 180 ${ox - 22} 180 ${ox - 29} 190 C${ox - 19} 187 ${ox - 9} 188 ${ox} 190 Z" fill="url(#${p}gOlv)"/><path d="M${ox} 188 C${ox + 8} 179 ${ox + 19} 178 ${ox + 26} 187 C${ox + 17} 185 ${ox + 8} 187 ${ox} 190 Z" fill="url(#${p}gOlv)"/><path d="M${ox} 188 C${ox - 6} 176 ${ox - 15} 170 ${ox - 22} 171 C${ox - 14} 177 ${ox - 6} 183 ${ox} 189 Z" fill="url(#${p}gOlv)"/>`,
	) +
	`<path d="${smooth([
		[ox, 187],
		[ox + 1, 164],
		[ox + 5, 142],
		[ox + 13, 122],
		[ox + 25, 108],
	])}" fill="none" stroke="#33441C" stroke-width="1.8" stroke-linecap="round"/>` +
	grained(
		p,
		`${bloom(ox + 2, 163, 0.68, -8)}${bloom(ox + 8, 134, 0.6, 6)}${bloom(ox + 18, 111, 0.5, 16)}<ellipse cx="${ox + 27}" cy="106" rx="2.4" ry="3.2" transform="rotate(40 ${ox + 27} 106)" fill="#B04A7F"/>`,
	);

// ---------- assemble ----------
const background = `<rect x="0" y="0" width="480" height="360" fill="${BG}"/>
<g>${[
	[30, 40, 0.85],
	[452, 300, 0.8, 12],
]
	.map(([x, y, s, r = 0]) => use(p, 'burst', x, y, r, s))
	.join('')}${[
	[100, 26, 0.9],
	[36, 150, 0.65],
	[440, 34, 0.7],
	[458, 182, 0.6],
	[26, 300, 0.75],
	[404, 338, 0.55],
	[140, 338, 0.6],
]
	.map(([x, y, s]) => use(p, 'star', x, y, 0, s))
	.join('')}<g fill="${CREAM}">${[
	[60, 18],
	[146, 14],
	[20, 96],
	[70, 100],
	[52, 206],
	[196, 14],
	[286, 12],
	[340, 30],
	[420, 92],
	[470, 70],
	[466, 128],
	[440, 236],
	[18, 250],
	[58, 340],
	[240, 346],
	[320, 344],
	[470, 344],
	[470, 270],
]
	.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${[1.0, 1.2, 1.4, 1.1, 1.3][i % 5]}" opacity="0.9"/>`)
	.join('')}</g></g>`;
const pool = `<path d="M54 318 C70 308 160 308 240 308 C320 308 410 307 426 316 C434 322 414 328 360 329 C280 331 170 331 92 329 C66 328 48 324 54 318 Z" fill="#3A5233" filter="url(#${p}chalk)"/>
<path d="M90 317 C150 313 330 313 390 316 C398 320 380 324 330 325 C250 326 150 326 100 324 C88 323 86 319 90 317 Z" fill="#2E4329" filter="url(#${p}chalk)" opacity="0.8"/>`;
const leaves = G.leaves(p, [
	['oak', 30, 96, -24, 0.9],
	['olv', 62, 176, 28, 0.75],
	['oak', 448, 108, 30, 0.85],
	['olv', 420, 210, -36, 0.8],
	['oak', 456, 256, 14, 0.62],
	['olv', 34, 270, -14, 0.7],
	['oak', 40, 210, 140, 0.55],
]);

const body = [
	background,
	leaves,
	pool,
	windowPane,
	frame,
	orchid,
	lamp,
	chair,
	`<g clip-path="url(#${p}aboveTable)">${torso}${sleeves}</g>${head}`,
	table,
	contacts,
	board,
	mug2,
	steam(mug2x - 2, 228),
	mug,
	paws,
	steam(mx - 1, 220),
	steam(mx + 5, 218),
].join('\n');

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(
	out,
	G.card(
		p,
		G.defs(p) + extraDefs,
		body,
		'Everroom: a fox host at the café table by the night window, a free chair waiting',
	),
);
console.log('wrote', path.relative(process.cwd(), out));
