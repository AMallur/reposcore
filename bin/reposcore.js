#!/usr/bin/env node
'use strict';

const { program } = require('commander');
const path = require('path');
const chalk = require('chalk');
const { scoreRepo } = require('../src/scorer');

program
  .name('reposcore')
  .description('Grade your repo on docs, tests, CI, security, and dependencies')
  .version('1.0.0')
  .argument('[dir]', 'Repo directory to score', '.')
  .option('--json', 'Output as JSON')
  .option('--md', 'Output as Markdown (for README badges)')
  .option('--fail-under <n>', 'Exit with code 1 if score is below N', parseInt)
  .option('--no-details', 'Only show dimension totals, not individual checks')
  .action(run);

function bar(score, max, width = 20) {
  const filled = Math.round((score / max) * width);
  const empty = width - filled;
  return chalk.green('█'.repeat(filled)) + chalk.dim('░'.repeat(empty));
}

function gradeChalk(grade) {
  if (grade.startsWith('A')) return chalk.green.bold(grade);
  if (grade.startsWith('B')) return chalk.blue.bold(grade);
  if (grade.startsWith('C')) return chalk.yellow.bold(grade);
  if (grade.startsWith('D')) return chalk.red.bold(grade);
  return chalk.red.bold(grade);
}

function run(dir, opts) {
  const repoPath = path.resolve(dir);
  const result = scoreRepo(repoPath);

  // JSON output
  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
    if (opts.failUnder && result.score < opts.failUnder) process.exit(1);
    return;
  }

  // Markdown output
  if (opts.md) {
    console.log(renderMarkdown(result));
    if (opts.failUnder && result.score < opts.failUnder) process.exit(1);
    return;
  }

  // Terminal output
  console.log('');
  console.log(chalk.bold('reposcore') + chalk.dim(' — ' + repoPath));
  console.log(chalk.dim('─'.repeat(60)));
  console.log('');

  // Big grade
  const grade = gradeChalk(result.grade);
  console.log(`  ${grade}  ${chalk.bold(result.score + '/' + result.max + ' pts')}  ${chalk.dim(result.percent + '%')}`);
  console.log('');

  // Dimensions
  for (const dim of result.dimensions) {
    const pct = dim.percent;
    const barStr = bar(dim.score, dim.max);
    const label = `${dim.icon} ${dim.label}`;
    const pts = chalk.dim(`${dim.score}/${dim.max}`);
    console.log(`  ${label.padEnd(20)} ${barStr}  ${pts}`);

    if (opts.details !== false) {
      const failing = dim.checks.filter(c => !c.passed);
      for (const check of failing) {
        console.log(`    ${chalk.red('✗')} ${chalk.dim(check.label)}  ${chalk.dim('-' + check.points + 'pts')}`);
      }
      if (failing.length) console.log('');
    }
  }

  // Recommendations
  const allFailing = result.dimensions.flatMap(d => d.checks.filter(c => !c.passed));
  const highValue = allFailing.filter(c => c.points >= 4).sort((a, b) => b.points - a.points);

  if (highValue.length) {
    console.log(chalk.bold('  Top fixes:'));
    for (const fix of highValue.slice(0, 4)) {
      console.log(`  ${chalk.yellow('→')} ${fix.label} ${chalk.dim('(+' + fix.points + 'pts)')}`);
    }
    console.log('');
  }

  // Summary line
  console.log(chalk.dim('─'.repeat(60)));
  console.log(chalk.dim(`  Generated ${result.generatedAt}`));
  console.log('');

  if (opts.failUnder && result.score < opts.failUnder) {
    console.error(chalk.red(`✗ Score ${result.score} is below threshold ${opts.failUnder}`));
    process.exit(1);
  }
}

function renderMarkdown(result) {
  const lines = [
    `## Repo health — ${result.grade} (${result.score}/${result.max})`,
    '',
    `![Score](https://img.shields.io/badge/score-${result.score}%2F100-${result.grade.startsWith('A') ? 'brightgreen' : result.grade.startsWith('B') ? 'blue' : 'orange'})`,
    '',
    '| Dimension | Score |',
    '|---|---|',
    ...result.dimensions.map(d => `| ${d.icon} ${d.label} | ${d.score}/${d.max} |`),
    '',
    '<details>',
    '<summary>Detailed results</summary>',
    '',
    ...result.dimensions.flatMap(d => [
      `### ${d.icon} ${d.label}`,
      '',
      ...d.checks.map(c => `- ${c.passed ? '✅' : '❌'} ${c.label} (${c.points}pts)`),
      '',
    ]),
    '</details>',
  ];
  return lines.join('\n');
}

program.parse();
