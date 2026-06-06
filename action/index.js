'use strict';

// GitHub Action runner for reposcore
const core = require('@actions/core');
const github = require('@actions/github');
const path = require('path');
const { scoreRepo } = require('../src/scorer');

async function main() {
  const dir = path.resolve(core.getInput('dir') || '.');
  const failUnder = parseInt(core.getInput('fail-under') || '0', 10);
  const postComment = core.getInput('post-comment') === 'true';
  const token = core.getInput('token');

  core.info(`Scoring repository at: ${dir}`);
  const result = scoreRepo(dir);

  // Set outputs
  core.setOutput('score', result.score);
  core.setOutput('grade', result.grade);
  core.setOutput('json', JSON.stringify(result));

  // Print summary to Actions log
  core.info(`\n  Grade: ${result.grade}  (${result.score}/${result.max})\n`);
  for (const dim of result.dimensions) {
    core.info(`  ${dim.icon} ${dim.label}: ${dim.score}/${dim.max}`);
    dim.checks.filter(c => !c.passed).forEach(c => {
      core.info(`      ✗ ${c.label}`);
    });
  }

  // Job summary
  const summaryLines = [
    `## reposcore — ${result.grade} (${result.score}/100)`,
    '',
    `| Dimension | Score | % |`,
    `|---|---|---|`,
    ...result.dimensions.map(d =>
      `| ${d.icon} ${d.label} | ${d.score}/${d.max} | ${d.percent}% |`
    ),
    '',
    '<details><summary>Failed checks</summary>',
    '',
    ...result.dimensions.flatMap(d =>
      d.checks.filter(c => !c.passed).map(c => `- ❌ **${d.label}**: ${c.label} (-${c.points}pts)`)
    ),
    '',
    '</details>',
  ];

  await core.summary.addRaw(summaryLines.join('\n')).write();

  // PR comment
  if (postComment && token && github.context.payload.pull_request) {
    const octokit = github.getOctokit(token);
    const { owner, repo } = github.context.repo;
    const prNumber = github.context.payload.pull_request.number;

    const body = [
      `### 🏷️ reposcore: **${result.grade}** (${result.score}/100)`,
      '',
      '| Dimension | Score |',
      '|---|---|',
      ...result.dimensions.map(d => `| ${d.icon} ${d.label} | ${d.score}/${d.max} |`),
      '',
      `*Run \`reposcore --md\` locally for details*`,
    ].join('\n');

    await octokit.rest.issues.createComment({ owner, repo, issue_number: prNumber, body });
  }

  // Fail under threshold
  if (failUnder > 0 && result.score < failUnder) {
    core.setFailed(`Score ${result.score} is below the required threshold of ${failUnder}`);
  }
}

main().catch(e => core.setFailed(e.message));
