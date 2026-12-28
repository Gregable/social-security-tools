/**
 * Shows what the working tree changes on screen, compared with another commit.
 *
 *   npm run visual                    # against where this branch left main
 *   npm run visual -- --base HEAD^1   # against any commit
 *   npm run visual -- --approved dir  # and set aside what was approved
 *
 * Both sides are built and pictured in one run on one machine, so no pictures
 * are kept between runs. Writes everything to OUTPUT.
 */

import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { splitByApproval, writeApproval } from './approval.js';
import { captureStories } from './capture.js';
import { changedNames, comparePictures, pictureFile } from './compare.js';
import { packReport, summarize, writeReport } from './report.js';

/** @typedef {import('./capture.js').Failure} Failure */

const OUTPUT = path.resolve('visual-output');
/**
 * A larger report stays a directory. As one page, a third larger again, it
 * would be slow to open.
 */
const MAX_PACKED_BYTES = 40_000_000;

const at = (/** @type {string[]} */ ...parts) => path.join(OUTPUT, ...parts);

/**
 * @param {string} command
 * @param {string[]} args
 * @param {string} [cwd]
 */
function run(command, args, cwd) {
  execFileSync(command, args, {
    cwd,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, STORYBOOK_DISABLE_TELEMETRY: '1' },
  });
}

/**
 * @param {string} commit
 * @returns {string} directory with that commit's files and packages
 */
function checkOut(commit) {
  const source = at('base-source');
  mkdirSync(source, { recursive: true });
  run('git', ['archive', '--output', at('base.tar'), commit]);
  run('tar', ['-xf', at('base.tar'), '-C', source]);
  const lockfile = (/** @type {string} */ directory) =>
    readFileSync(path.join(directory, 'package-lock.json'), 'utf8');
  if (lockfile(source) === lockfile('.')) {
    symlinkSync(
      path.resolve('node_modules'),
      path.join(source, 'node_modules')
    );
  } else {
    run('npm', ['ci', '--no-audit', '--no-fund'], source);
  }
  return source;
}

/**
 * @param {string} source
 * @param {string} storybook directory to build to
 */
function buildStorybook(source, storybook) {
  run('npx', ['storybook', 'build', '--quiet', '-o', storybook], source);
}

/**
 * Pictures the base. A story that is broken there must not hold up the change
 * that mends it, so this only reports it.
 *
 * @returns {Promise<Failure[]>} stories without a picture
 */
async function captureBefore() {
  const options = { storybook: at('before-storybook'), output: at('before') };
  const failures = await captureStories(options);
  if (failures.length === 0) return [];
  const only = failures.map(({ name }) => name);
  return captureStories({ ...options, only });
}

/**
 * Pictures the working tree, where every story has to render.
 */
async function captureAfter() {
  const failures = await captureStories({
    storybook: at('after-storybook'),
    output: at('after'),
  });
  failWith('Stories that do not render', failures);
}

/**
 * @param {string} problem
 * @param {Failure[]} failures
 */
function failWith(problem, failures) {
  if (failures.length === 0) return;
  const list = failures.map(({ name, reason }) => `  ${name}: ${reason}`);
  throw new Error(`${problem}:\n${list.join('\n')}`);
}

/**
 * @param {import('./report.js').Group[]} groups
 * @returns {'none' | 'page' | 'directory'} the form the report has
 */
function buildReport(groups) {
  if (groups.every(({ changes }) => changedNames(changes).length === 0)) {
    return 'none';
  }
  const directory = at('report');
  writeReport({
    groups,
    before: at('before'),
    after: at('after'),
    output: directory,
  });
  if (sizeOf(directory) > MAX_PACKED_BYTES) {
    console.log(`Report: ${path.join(directory, 'index.html')}`);
    return 'directory';
  }
  const page = at('visual-report.html');
  writeFileSync(page, packReport(directory));
  console.log(`Report: ${page}`);
  return 'page';
}

/**
 * @param {string} directory
 * @returns {number} bytes in all files below it
 */
function sizeOf(directory) {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .map((file) => statSync(path.join(directory, file)))
    .filter((stats) => stats.isFile())
    .reduce((total, { size }) => total + size, 0);
}

async function main() {
  const { values } = parseArgs({
    options: {
      base: { type: 'string' },
      approved: { type: 'string', default: 'visual-approved' },
    },
  });
  const base =
    values.base ??
    execFileSync('git', ['merge-base', 'origin/main', 'HEAD'], {
      encoding: 'utf8',
    }).trim();

  rmSync(OUTPUT, { recursive: true, force: true });
  buildStorybook(checkOut(base), at('before-storybook'));
  buildStorybook('.', at('after-storybook'));
  const brokenBefore = await captureBefore();
  await captureAfter();
  // Without a picture on either side, nobody would see that it is gone.
  failWith(
    'Deleted stories that do not render on the base either',
    brokenBefore.filter(
      ({ name }) => !existsSync(pictureFile(at('after'), name))
    )
  );

  const changes = comparePictures(at('before'), at('after'));
  const { toReview, alreadyApproved } = splitByApproval({
    changes,
    pictures: OUTPUT,
    approval: path.resolve(values.approved),
  });
  // The report lists stories by name, so the numbers put new ones first.
  const groups = [
    { title: 'To review', directory: '1-to-review', changes: toReview },
    {
      title: 'Already approved',
      directory: '2-already-approved',
      changes: alreadyApproved,
    },
  ];
  const summary = summarize(groups, brokenBefore);
  writeFileSync(at('summary.md'), summary);
  console.log(summary);

  writeApproval({ changes, pictures: OUTPUT, approval: at('approval') });
  const report = buildReport(groups);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `to-review=${changedNames(toReview).length}\nreport=${report}\n`
    );
  }
}

await main();
