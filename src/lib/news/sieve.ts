// Finds what may be good news among everything the sources publish: fixed Swedish words, no language model. It only
// suggests; the owner picks what hangs on the square. The question it asks is "did something get better for someone?".
import type { FeedItem } from './feed.js';

export interface Candidate extends FeedItem {
	/** The source's id (sources.ts). */
	readonly source: string;
	readonly score: number;
	/** The words that spoke for it, for the owner to see. */
	readonly why: readonly string[];
}

const DAY = 24 * 60 * 60_000;
export const MAX_AGE = 7 * DAY;
export const MAX_CANDIDATES = 25;

/** The start of a word, so that a stem also finds its endings and compounds; `$` after a stem means the whole word. */
const words = (stems: string): RegExp =>
	new RegExp(
		stems
			.trim()
			.split(/\s+/)
			.map((s) => `(?<!\\p{L})${s.replaceAll('_', ' ').replace(/\$$/, '(?!\\p{L})')}\\p{L}*`)
			.join('|'),
		'giu',
	);

/** Something bad: in the headline it is not good news, whatever else is said. */
const BAD = words(`
	död dör$ dog$ avlid omkom mord mörd dråp skjut$ skjuten skjutning skott$ sköt$ spräng explosion bomb terror krig attack
	våld misshand överfall rån$ rånad rånare stöld inbrott knark narkotika gäng kriminell brott$ brotts åtal häkt gripen
	grips gripna dömd döms fängelse polis olyck krock kollision brand$ brann$ branden bränder skadad skadade skadas skador
	sjukdom cancer smitt epidemi pandemi självmord svält flykting konkurs varsel varsla uppsägning uppsagd nedlägg läggs_ned
	kris$ krisen kriser katastrof storm$ översvämning torka$ utrot hotad hotar hot$ hotet varnar varning larm$ larmar larmet kritik
	kritiser oro$ oroas oroar oroande oroväckande rasar ras$ skandal fusk bluff bedräg korrupt missbruk övergrepp övervåld
	våldtäkt försvunnen saknas$ förbud förbjud stoppas$ stäms tvingas strejk konflikt problem brist förlust förlorar sämre
	försämr värre risk giftig gifter förgift förore mobb hat$ hatbrott diskriminer ensamhet fattigdom trump
	putin ryss kreml nato$ militär försvars inte kopplas_till samband drabba sörj begrav böter granskning stängs
	polisanmäl dumpad`);

/** Less of something bad is good. */
const LESS_BAD = new RegExp(
	String.raw`(?<!\p{L})(?:färre|minsk\p{L}*|mindre|lägre|halver\p{L}*|slipper|förebygg\p{L}*|bota\p{L}*|skydda\p{L}*|bromsa\p{L}*|överlev\p{L}*|(?:behandling|vaccin|medicin|skydd|hjälp)\p{L}*\s(?:mot|vid|för))\s(?:\p{L}+\s){0,3}?` +
		String.raw`(?:död|dör|cancer|sjukdom|olyck|skador|brott|våld|utsläpp|smitt|infektion|fattigdom|ensamhet|mobb|stress|risk|svält|brist|förore|demens|depression|diabetes)\p{L}*(?:\s(?:i|av|på)\s\p{L}+)?`,
	'giu',
);
/** More of it is not, nor less of something good. */
const WORSE = new RegExp(
	String.raw`(?<!\p{L})(?:(?:fler|ökar|ökad\p{L}*|ökande|högre|större)\s(?:\p{L}+\s){0,2}?(?:död|dör|sjuk|olyck|skad|brott|våld|utsläpp|smitt|risk|arbetslös|skuld|kostnad)\p{L}*|(?:minsk\p{L}*|färre|sämre|lägre)\s(?:\p{L}+\s){0,2}?(?:stöd|bidrag|jobb|lärare|resurser|anslag|tillgång|fågl|insekt|bin$|arter|förtroende|chans)\p{L}*)`,
	'giu',
);

/** Something got better. Strong words count for more than weak ones. */
const STRONG = words(`
	genombrott räddad räddar räddade rekord återvän återhämt återställ återinför frisk$ friska$ friskare
	botad botas lyckad lyckats lyckas$ succé jubileum jubel prisas prisad belönas belönad hyllas hyllar bättre$ förbättr
	bryter_mark först_i_världen goda_nyhet grönt_ljus nya_arter äntligen fredas fredad naturreservat blomstrar frivillig volontär samlade_in
	skänker skänkt donerar donerat gratis fossilfri växer_fram skyddas$ nyöppnad`);
const WEAK = words(`
	ny_metod nya_metoder ny_behandling ny_teknik upptäck hittat hittar hopp$ hoppfull glad glädje hjälper hjälp hjälpte stöttar stöd$
	första_gången tillbaka_i tillbaka_på firar$ öppnar$ gynnar bjuder_in hållbar klimatsmart förnybar solceller vindkraft återbruk återvinn trivs trygg stark starkare
	invigs invigd invigning tillsammans grannar gemenskap bibliotek odla odling läker läkning vinner$ vann$
	pris$ stipendium lovande smart enklare billigare biologisk_mångfald livskvalitet`);

/** Not news about anything getting better, whatever words it uses. */
const NOT_NEWS = words(
	'annons reklam god_jul gott_nytt recension chatt sant_eller_falskt på_spåret så_gör_du så_här_gör_du quiz podd tävling krönika ledare$ insändare debatt disput kalendarium webbinarium seminarium',
);
const SPORT = /\/(?:sport|annons|debatt|ledare|opinion|kronika)(?:\/|$)/i;

const found = (text: string, what: RegExp): string[] => [
	...new Set((text.match(what) ?? []).map((w) => w.toLowerCase())),
];

/** How good the news looks, with the words that say so, or null when it does not look good at all. */
export function weigh(item: Pick<FeedItem, 'title' | 'summary' | 'url'>): { score: number; why: string[] } | null {
	if (SPORT.test(new URL(item.url).pathname) || found(item.title, NOT_NEWS).length > 0) return null;
	const why = new Set<string>();
	let score = 0;
	for (const [text, weight] of [
		[item.title, 2],
		[item.summary, 1],
	] as const) {
		const worse = found(text, WORSE);
		if (weight === 2 && worse.length > 0) return null;
		score -= worse.length * 3;
		const less = found(text, LESS_BAD);
		// "färre dör i cancer": the bad words belong to the good news
		const rest = less.length > 0 ? text.replace(LESS_BAD, ' ') : text;
		const bad = found(rest, BAD);
		if (weight === 2 && bad.length > 0) return null;
		score -= bad.length * 2;
		const strong = found(rest, STRONG);
		const weak = found(rest, WEAK);
		score += weight * (less.length * 3 + strong.length * 2 + weak.length);
		for (const w of [...less, ...strong, ...weak]) why.add(w);
	}
	return score >= 2 ? { score, why: [...why].slice(0, 6) } : null;
}

/** Whether two headlines tell the same story: most of their longer words are the same. */
export function sameStory(a: string, b: string): boolean {
	const long = (s: string): Set<string> => new Set(s.toLowerCase().match(/\p{L}{4,}/gu) ?? []);
	const [x, y] = [long(a), long(b)];
	const shared = [...x].filter((w) => y.has(w)).length;
	return shared > 0 && shared / Math.min(x.size, y.size) >= 0.6;
}

/** What the owner chooses from, best first: fresh, told once, and mixed so that no source fills the top. */
export function sift(items: readonly (FeedItem & { readonly source: string })[], now: number): Candidate[] {
	const good = items
		.filter((i) => i.at > now - MAX_AGE && i.at < now + DAY / 4)
		.flatMap((i) => {
			const weight = weigh(i);
			// a day's age costs half a point: today's news before last week's, when they are about as good
			return weight ? [{ ...i, ...weight, rank: weight.score - (now - i.at) / DAY / 2 }] : [];
		})
		.sort((a, b) => b.rank - a.rank);
	const picked: (typeof good)[number][] = [];
	const perSource = new Map<string, number>();
	const waiting: typeof picked = [];
	for (const c of good) {
		if ([...picked, ...waiting].some((p) => p.url === c.url || sameStory(p.title, c.title))) continue;
		const n = perSource.get(c.source) ?? 0;
		perSource.set(c.source, n + 1);
		(n < 2 ? picked : waiting).push(c);
	}
	return [...picked, ...waiting]
		.slice(0, MAX_CANDIDATES)
		.map(({ title, summary, url, at, source, score, why }) => ({ title, summary, url, at, source, score, why }));
}
