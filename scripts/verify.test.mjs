import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { decidingFiles, putReceipt, readReceipt, renderReceipt, whyNot } from './receipt.mjs';

const [head, main, tree, other] = ['a', 'b', 'c', 'd'].map((letter) => letter.repeat(40));
/** @type {import('./receipt.mjs').Receipt} */
const passed = { version: 1, head, main, tree, verdict: 'pass' };
const markdown = renderReceipt(passed, ['✔ lint (44 s) '], []);

describe('the receipt in a PR description', () => {
	it('is read back as it was written', () => {
		expect(readReceipt(putReceipt('What changed.', markdown))).toEqual(passed);
	});

	it('replaces an earlier one and leaves the words alone', () => {
		const failed = renderReceipt({ ...passed, verdict: 'fail' }, ['✘ test failed'], []);
		const body = putReceipt(putReceipt('What changed.\n\nCosts $& and $1.', failed), markdown);
		expect(body).toBe(`What changed.\n\nCosts $& and $1.\n\n${markdown}\n`);
	});

	it('is nothing when missing or unreadable', () => {
		expect(readReceipt('What changed.')).toBeUndefined();
		expect(readReceipt(markdown.replace(tree, 'short'))).toBeUndefined();
		expect(readReceipt(markdown.replace('"version":1', '"version":'))).toBeUndefined();
	});

	it('names the files that decide what passes', () => {
		const files = ['src/app.html', 'scripts/check-q.sh', '.claude/hooks/on-stop.sh', 'scripts/check-q.sh.md'];
		expect(decidingFiles(files)).toEqual(['scripts/check-q.sh', '.claude/hooks/on-stop.sh']);
		expect(renderReceipt(passed, [], decidingFiles(files))).toContain('changes the check itself');
	});
});

describe('a receipt holds', () => {
	it('for the commit and the main it was checked with', () => {
		expect(whyNot(passed, { head, tree })).toBeUndefined();
	});

	it('for nothing else', () => {
		expect(whyNot(undefined, { head, tree })).toMatch('no receipt');
		expect(whyNot({ ...passed, verdict: 'fail' }, { head, tree })).toMatch('failed');
		expect(whyNot(passed, { head: other, tree })).toMatch('new commits');
		expect(whyNot(passed, { head, tree: other })).toMatch('main has moved');
		expect(whyNot(passed, { head, tree: undefined })).toMatch('conflicts');
	});
});

describe('the bash guard', () => {
	/** @param {string} command */
	const denied = (command) => {
		const input = JSON.stringify({ tool_input: { command }, cwd: process.cwd() });
		return spawnSync('python3', ['.claude/hooks/bash-guard.py'], { input, encoding: 'utf8' }).stdout.includes(
			'"deny"',
		);
	};
	const pulls = 'repos/joeldenke/everroom/pulls';

	it.each([
		`gh api -X PUT ${pulls}/7/merge -f merge_method=squash`,
		`cd /tmp && gh api ${pulls}/7/merge --method PUT`,
		`gh api -X PUT ${pulls}/7/ccr/auto_merge -f merge_method=squash | cat`,
		`curl -XPUT https://api.github.com/${pulls}/7/merge`,
		'gh pr merge 7 --squash',
		'gh api repos/joeldenke/everroom/merges -f base=main -f head=x',
		'gh api -X PATCH repos/joeldenke/everroom/git/refs/heads/main -f sha=x',
	])('stops %s', (command) => {
		expect(denied(command)).toBe(true);
	});

	it.each([
		'node scripts/verify.mjs merge 7 --owner-said-yes',
		`gh api ${pulls}/7/merge`,
		`gh api ${pulls}/7 --jq .merged`,
		`gh api -X PATCH ${pulls}/7 -f title=x`,
		'git merge --no-edit origin/main',
		'git push origin origin/main:refs/heads/sandbox',
		`git commit -m "$(cat <<'EOF'\nStop gh pr merge\nEOF\n)"`,
	])('lets %s through', (command) => {
		expect(denied(command)).toBe(false);
	});
});
