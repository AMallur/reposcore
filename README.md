# reposcore 📊

> Grade your GitHub repo on docs, tests, CI, security, and dependencies. Get an A+ or know exactly what to fix.

[![npm version](https://img.shields.io/npm/v/reposcore.svg)](https://npmjs.com/package/reposcore)
[![npm downloads](https://img.shields.io/npm/dm/reposcore.svg)](https://npmjs.com/package/reposcore)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/yourusername/reposcore/actions/workflows/ci.yml/badge.svg)](https://github.com/yourusername/reposcore/actions)

## What it checks

```
  A-  82/100 pts  82%

  📄 Documentation   ████████████████░░░░  20/25
    ✗ CHANGELOG / release notes  -4pts
    ✗ Code of conduct  -3pts

  🧪 Testing          ████████████████░░░░  22/25
    ✗ Coverage configured  -4pts

  🔄 CI/CD            ████████████████████  20/20

  🔒 Security         ████████████████░░░░  16/20
    ✗ Dependabot / Renovate configured  -5pts

  📦 Dependencies     ████████████████████  10/10

  Top fixes:
  → Dependabot / Renovate configured (+5pts)
  → Coverage configured (+4pts)
  → CHANGELOG / release notes (+4pts)
```

## Install

```bash
# Global CLI
npm install -g reposcore

# GitHub Action (see below)
```

## Usage

```bash
# Score current directory
reposcore

# Score a specific repo
reposcore ./my-project

# Fail CI if score drops below 75
reposcore --fail-under 75

# Output JSON for custom reporting
reposcore --json | jq '.grade'

# Output Markdown for your README
reposcore --md
```

## GitHub Action

Drop this into `.github/workflows/score.yml`:

```yaml
name: Repo health check

on:
  push:
    branches: [main]
  pull_request:

jobs:
  score:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Score repository
        uses: yourusername/reposcore@v1
        with:
          fail-under: 70
          post-comment: true
```

The action:
- Runs on every PR and push to main
- Posts a score summary to the GitHub job summary
- Posts a comment on PRs with the breakdown
- Fails the workflow if score drops below your threshold

## Scoring rubric

### 📄 Documentation (25 pts)

| Check | Points |
|---|---|
| README exists | 5 |
| README is substantial (>500 bytes) | 5 |
| CONTRIBUTING guide | 4 |
| CHANGELOG / release notes | 4 |
| LICENSE file | 4 |
| Code of conduct | 3 |

### 🧪 Testing (25 pts)

| Check | Points |
|---|---|
| Test directory or test files | 7 |
| Test framework configured | 6 |
| Test script in package.json / Makefile | 5 |
| Coverage configured | 4 |
| E2E or integration tests | 3 |

### 🔄 CI/CD (20 pts)

| Check | Points |
|---|---|
| GitHub Actions workflow | 8 |
| CI configuration (any provider) | 6 |
| Release / publish workflow | 3 |
| PR / issue templates | 3 |

### 🔒 Security (20 pts)

| Check | Points |
|---|---|
| SECURITY.md / vulnerability reporting policy | 6 |
| Dependabot / Renovate configured | 5 |
| No obvious secrets in repo | 5 |
| .env.example (not .env committed) | 4 |

### 📦 Dependencies (10 pts)

| Check | Points |
|---|---|
| Lockfile committed | 4 |
| .gitignore present | 3 |
| Runtime version specified (.nvmrc, .python-version, etc.) | 3 |

## Letter grades

| Grade | Score |
|---|---|
| A+ | 90–100 |
| A | 85–89 |
| A- | 80–84 |
| B+ | 77–79 |
| B | 73–76 |
| B- | 70–72 |
| C+ | 67–69 |
| C | 63–66 |
| C- | 60–62 |
| D | 50–59 |
| F | < 50 |

## Language support

reposcore works with any language by detecting framework-specific files:

| Language | Detection |
|---|---|
| JavaScript / TypeScript | `package.json`, lockfiles, jest/vitest config |
| Python | `pyproject.toml`, `requirements.txt`, `pytest.ini` |
| Ruby | `Gemfile`, `.rspec`, `spec/` |
| Go | `go.mod`, `*_test.go` files |
| Rust | `Cargo.toml`, `Cargo.lock` |

## Options

```
Arguments:
  [dir]               Repo directory to score (default: ".")

Options:
  --json              Output as JSON
  --md                Output as Markdown (for README integration)
  --fail-under <n>    Exit 1 if score is below N
  --no-details        Only show dimension totals, not individual checks
  -V, --version       Print version
  -h, --help          Show help
```

## Architecture

```
reposcore/
├── bin/
│   └── reposcore.js         # CLI entry + terminal reporter
├── src/
│   ├── scorer.js            # Core engine — all checks and scoring
│   ├── checks/
│   │   ├── documentation.js # Doc checks
│   │   ├── testing.js       # Test checks
│   │   ├── ci.js            # CI/CD checks
│   │   ├── security.js      # Security checks
│   │   └── dependencies.js  # Dependency checks
│   └── reporters/
│       ├── terminal.js      # Chalk output
│       ├── json.js          # JSON reporter
│       └── markdown.js      # Markdown reporter
├── action/
│   └── index.js             # GitHub Actions runner
├── action.yml               # Action definition
└── tests/
    ├── scorer.test.js
    └── fixtures/
        ├── perfect-repo/    # All checks passing
        └── empty-repo/      # All checks failing
```

## Adding custom checks

```javascript
const { ALL_DIMENSIONS } = require('reposcore');

// Add a custom check to the documentation dimension
ALL_DIMENSIONS.find(d => d.id === 'documentation').checks.myCheck = {
  label: 'API documentation exists',
  points: 3,
  check(dir) {
    return require('fs').existsSync(require('path').join(dir, 'docs/api'));
  }
};
```

## Programmatic API

```javascript
const { scoreRepo } = require('reposcore');

const result = scoreRepo('/path/to/my-repo');

console.log(result.grade);        // "A-"
console.log(result.score);        // 82
console.log(result.dimensions);   // Array of dimension results
```

## FAQ

**Does it make any network requests?**  
No. All checks are local file system checks. No data leaves your machine.

**Can I disable specific checks?**  
Yes — pass a config file with `--config reposcore.json` (coming in v1.1).

**Does it check GitHub-specific things like star count or forks?**  
No. reposcore only evaluates things you control — files in the repo itself.

## Contributing

PRs welcome. Run `npm test` before submitting. Adding new checks is easy — see `src/scorer.js`.

## License

MIT © Your Name
