// Builds the static site and publishes it to the gh-pages branch, which GitHub Pages serves.
//   npm run deploy:pages
// gh-pages only ever holds the latest build, so it is replaced on each deploy.
import './build-pages.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

const remote = git(ROOT, 'remote', 'get-url', 'origin');
const author = ['-c', `user.name=${git(ROOT, 'config', 'user.name')}`, '-c', `user.email=${git(ROOT, 'config', 'user.email')}`];

git(DIST, 'init', '-q', '-b', 'gh-pages');
git(DIST, '-c', 'core.safecrlf=false', 'add', '-A');
git(DIST, ...author, 'commit', '-q', '-m', `Deploy ${new Date().toISOString()}`);
// Prefer the GitHub CLI's sign-in for this one push, so that a different account saved in
// Git Credential Manager is not picked up by mistake. No git settings are changed.
let signIn = [];
try {
  execFileSync('gh', ['auth', 'status'], { stdio: 'ignore' });
  signIn = ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential'];
} catch { /* no GitHub CLI: use git's own sign-in */ }
git(DIST, ...signIn, 'push', '--force', remote, 'gh-pages');
fs.rmSync(path.join(DIST, '.git'), { recursive: true, force: true });
console.log('Published to the gh-pages branch. The live site updates in a minute or two.');
