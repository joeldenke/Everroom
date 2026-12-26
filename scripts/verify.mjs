// Checks a pull request the way GitHub used to (ADR 0013), in a cloud session:
//   node scripts/verify.mjs run <pr>      checks the PR merged with the latest main, puts the receipt in its description
//   node scripts/verify.mjs check <pr>    says whether its receipt still holds
//   node scripts/verify.mjs merge <pr> --owner-said-yes    merges it, only on a receipt that holds
// Exit codes: 0 yes, 1 no (the check failed, the receipt does not hold), 2 could not run, 3 conflicts with main.
// One run at a time per machine: the end-to-end tests use a fixed port.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { decidingFiles, putReceipt, readReceipt, renderReceipt, whyNot } from './receipt.mjs';

const REPO = 'joeldenke/everroom';
const ROOT = join(import.meta.dirname, '..');

/** @param {string} command @param {string[]} args @param {string} [input] */
const out = (command, args, input) =>
	execFileSync(command, args, { cwd: ROOT, encoding: 'utf8', input, maxBuffer: 64 * 1024 * 1024 }).trim();
/** @param {string[]} args */
const git = (...args) => out('git', args);

/** @param {string} number */
const pullRequest = (number) => {
	/** @type {unknown} */
	const pr = JSON.parse(
		out('gh', [
			'api',
			`repos/${REPO}/pulls/${number}`,
			'--jq',
			'{state, draft, body: (.body // ""), head: .head.sha, branch: .head.ref, from: .head.repo.full_name, base: .base.ref}',
		]),
	);
	/** @param {string} key */
	const text = (key) => String(Reflect.get(Object(pr), key));
	return {
		open: text('state') === 'open' && text('draft') === 'false',
		body: text('body'),
		head: text('head'),
		branch: text('branch'),
		ours: text('from').toLowerCase() === REPO && text('base') === 'main',
	};
};

/** The files that merging `head` into main gives, or undefined when they conflict. @param {string} head */
const mergedTree = (head) => {
	const merge = spawnSync('git', ['merge-tree', '--write-tree', '--no-messages', 'origin/main', head], {
		cwd: ROOT,
		encoding: 'utf8',
	});
	if (merge.status !== 0 && merge.status !== 1) throw new Error(`git merge-tree: ${merge.stderr}`);
	return merge.status === 0 ? merge.stdout.trim() : undefined;
};

/** The PR as it is now, fetched. @param {string} number */
const fetchPr = (number) => {
	const pr = pullRequest(number);
	// The check runs the branch's code on this machine: only branches of this repository, never a fork's.
	if (!pr.ours) throw new Error(`#${number} is not a branch of ${REPO} into main`);
	git('fetch', '-q', 'origin', '+main:refs/remotes/origin/main', `+${pr.branch}:refs/remotes/origin/${pr.branch}`);
	return { ...pr, main: git('rev-parse', 'origin/main'), tree: mergedTree(pr.head) };
};

/** @param {string} number */
const run = (number) => {
	const pr = fetchPr(number);
	if (pr.tree === undefined) {
		console.log(`#${number} conflicts with main: merge main into ${pr.branch}, push and ask again`);
		return 3;
	}
	const { head, main, tree } = pr;
	const merged = git('commit-tree', tree, '-p', main, '-p', head, '-m', `Check #${number} merged with main`);
	const dir = join(homedir(), 'everroom-verify', number);
	rmSync(dir, { recursive: true, force: true });
	git('worktree', 'prune');
	mkdirSync(join(dir, '..'), { recursive: true });
	git('worktree', 'add', '-q', '--detach', dir, merged);
	const install = spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: dir, encoding: 'utf8' });
	const check =
		install.status === 0
			? spawnSync('scripts/check-q.sh', { cwd: dir, encoding: 'utf8', timeout: 45 * 60_000 })
			: install;
	const passed = check.status === 0;
	const steps =
		install.status === 0 ? check.stdout.split('\n').filter((line) => /^[✔✘-] /.test(line)) : ['✘ npm ci failed'];
	if (check.status === null) steps.push('✘ stopped before it was done');
	const deciding = decidingFiles(git('diff', '--name-only', main, tree).split('\n'));
	const receipt = renderReceipt({ version: 1, head, main, tree, verdict: passed ? 'pass' : 'fail' }, steps, deciding);
	// Read again: the description may have been edited while the check ran.
	const body = putReceipt(pullRequest(number).body, receipt);
	out(
		'gh',
		['api', '-X', 'PATCH', `repos/${REPO}/pulls/${number}`, '--input', '-', '--silent'],
		JSON.stringify({ body }),
	);
	console.log(`#${number} ${passed ? 'pass' : 'fail'} head=${head}`);
	if (!passed) console.log(`${check.stdout}\n${check.stderr}`.trim().split('\n').slice(-70).join('\n'));
	return passed ? 0 : 1;
};

/** @param {string} number */
const check = (number) => {
	const pr = fetchPr(number);
	const reason = pr.open ? whyNot(readReceipt(pr.body), pr) : 'it is closed or a draft';
	console.log(
		reason ? `#${number} is not ready to merge: ${reason}` : `#${number} has a receipt that holds for ${pr.head}`,
	);
	return { head: pr.head, holds: reason === undefined };
};

/** @param {string} number */
const merge = (number) => {
	const { head, holds } = check(number);
	if (!holds) return 1;
	// GitHub refuses if the branch got a new commit in between.
	const args = ['-X', 'PUT', `repos/${REPO}/pulls/${number}/merge`, '-f', 'merge_method=squash', '-f', `sha=${head}`];
	console.log(out('gh', ['api', ...args, '--jq', '.message']));
	return 0;
};

const [command, number = '', yes] = process.argv.slice(2);
try {
	if (!/^\d+$/.test(number)) throw new Error('usage: node scripts/verify.mjs run|check|merge <pr>');
	if (command === 'run') process.exitCode = run(number);
	else if (command === 'check') process.exitCode = check(number).holds ? 0 : 1;
	else if (command === 'merge') {
		if (yes !== '--owner-said-yes') throw new Error('merge only when the owner has said yes: add --owner-said-yes');
		process.exitCode = merge(number);
	} else throw new Error('usage: node scripts/verify.mjs run|check|merge <pr>');
} catch (error) {
	console.error(`verify: ${error instanceof Error ? error.message : String(error)}`);
	process.exitCode = 2;
}
