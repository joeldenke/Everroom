// The receipt a check leaves in a PR's description, and when it still holds (ADR 0013). Pure: no git, no network.

/**
 * @typedef {object} Receipt
 * @property {1} version
 * @property {string} head the PR's commit that was checked
 * @property {string} main the commit on main it was merged with
 * @property {string} tree the files that came out of that merge, as git's tree id: exactly what was checked
 * @property {'pass' | 'fail'} verdict
 */

/** What decides that a change passes. A PR that touches it says so in its receipt, for the owner to see. */
const DECIDES = [
	'scripts/check-q.sh',
	'scripts/verify.mjs',
	'scripts/receipt.mjs',
	'playwright.config.ts',
	'eslint.config.js',
	'.claude/hooks/',
	'.claude/settings.json',
	'.github/workflows/',
];
const SECTION = /### Check receipt\n[\s\S]*?<!-- everroom-receipt \{[^\n]*\} -->/g;
const DATA = /<!-- everroom-receipt (\{[^\n]*\}) -->/;

/** The files among these that decide what passes. @param {string[]} files */
export const decidingFiles = (files) =>
	files.filter((file) => DECIDES.some((path) => (path.endsWith('/') ? file.startsWith(path) : file === path)));

/**
 * The receipt as Markdown, with its data in a comment at the end.
 * @param {Receipt} receipt
 * @param {string[]} steps check-q.sh's line per step
 * @param {string[]} deciding the PR's files that decide what passes
 */
export const renderReceipt = (receipt, steps, deciding) =>
	[
		'### Check receipt',
		'',
		`${receipt.verdict === 'pass' ? '✔ Passed' : '✘ Failed'}: \`scripts/check-q.sh\` in a cloud session, on ${receipt.head.slice(0, 7)} merged with main at ${receipt.main.slice(0, 7)}.`,
		'',
		...steps.map((step) => `- ${step.trim()}`),
		...(deciding.length ? ['', `**This PR changes the check itself:** ${deciding.join(', ')}`] : []),
		'',
		`<!-- everroom-receipt ${JSON.stringify(receipt)} -->`,
	].join('\n');

/** The PR description with this receipt in place of any earlier one, last. @param {string} body @param {string} receipt */
export const putReceipt = (body, receipt) => `${body.replaceAll(SECTION, '').trimEnd()}\n\n${receipt}\n`.trimStart();

/** The receipt in a PR description, or undefined when there is none that can be read. @param {string} body @returns {Receipt | undefined} */
export const readReceipt = (body) => {
	const data = DATA.exec(body.match(SECTION)?.at(-1) ?? '')?.[1];
	if (!data) return undefined;
	/** @type {unknown} */
	let value;
	try {
		value = JSON.parse(data);
	} catch {
		return undefined;
	}
	return isReceipt(value) ? value : undefined;
};

/** @param {unknown} value @returns {value is Receipt} */
const isReceipt = (value) =>
	typeof value === 'object' &&
	value !== null &&
	'version' in value &&
	value.version === 1 &&
	'verdict' in value &&
	(value.verdict === 'pass' || value.verdict === 'fail') &&
	['head', 'main', 'tree'].every((key) => /^[0-9a-f]{40}$/.test(String(Reflect.get(value, key))));

/**
 * Why the receipt does not cover the PR as it would be merged now, or undefined when it does.
 * @param {Receipt | undefined} receipt
 * @param {{ head: string; tree: string | undefined }} now the PR's commit, and the files merging it now gives (undefined: conflicts)
 */
export const whyNot = (receipt, now) => {
	if (now.tree === undefined) return 'it conflicts with main: merge main into the branch, push and ask again';
	if (!receipt) return 'it has no receipt: it has not been checked';
	if (receipt.verdict !== 'pass') return 'its check failed';
	if (receipt.head !== now.head) return 'it has new commits since the check: check it again';
	if (receipt.tree !== now.tree) return 'main has moved since the check: check it again';
	return undefined;
};
