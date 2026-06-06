'use strict';

/**
 * reposcore — Repo health scoring engine
 *
 * Grades repositories across 5 dimensions:
 *   📄 Documentation (25 pts)
 *   🧪 Testing       (25 pts)
 *   🔄 CI/CD         (20 pts)
 *   🔒 Security      (20 pts)
 *   📦 Dependencies  (10 pts)
 *
 * Total: 100 pts → Letter grade A–F
 */

const fs = require('fs');
const path = require('path');
const { execSync, spawnSync } = require('child_process');

// ── Utilities ─────────────────────────────────────────────────────────────────

function exists(filepath) {
  return fs.existsSync(filepath);
}

function existsAny(dir, names) {
  return names.some(n => fs.existsSync(path.join(dir, n)));
}

function readJson(filepath) {
  try {
    return JSON.parse(fs.readFileSync(filepath, 'utf8'));
  } catch {
    return null;
  }
}

function readFile(filepath) {
  try {
    return fs.readFileSync(filepath, 'utf8');
  } catch {
    return '';
  }
}

function glob(dir, pattern) {
  const result = spawnSync('find', [dir, '-name', pattern, '-not', '-path', '*/node_modules/*', '-not', '-path', '*/.git/*'], {
    encoding: 'utf8',
  });
  return (result.stdout || '').trim().split('\n').filter(Boolean);
}

function fileSize(filepath) {
  try {
    return fs.statSync(filepath).size;
  } catch {
    return 0;
  }
}

// ── Individual checks ─────────────────────────────────────────────────────────

// DOCUMENTATION (25 pts)
const docChecks = {
  readme: {
    label: 'README exists',
    points: 5,
    check(dir) {
      return existsAny(dir, ['README.md', 'README.rst', 'README.txt', 'README']);
    }
  },

  readmeQuality: {
    label: 'README is substantial (>500 bytes)',
    points: 5,
    check(dir) {
      const files = ['README.md', 'README.rst', 'README.txt'];
      for (const f of files) {
        const p = path.join(dir, f);
        if (exists(p) && fileSize(p) > 500) return true;
      }
      return false;
    }
  },

  contributing: {
    label: 'CONTRIBUTING guide',
    points: 4,
    check(dir) {
      return existsAny(dir, [
        'CONTRIBUTING.md', 'CONTRIBUTING.rst', '.github/CONTRIBUTING.md', 'docs/CONTRIBUTING.md'
      ]);
    }
  },

  changelog: {
    label: 'CHANGELOG / release notes',
    points: 4,
    check(dir) {
      return existsAny(dir, ['CHANGELOG.md', 'CHANGELOG', 'HISTORY.md', 'RELEASES.md', 'docs/CHANGELOG.md']);
    }
  },

  license: {
    label: 'LICENSE file',
    points: 4,
    check(dir) {
      return existsAny(dir, ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE']);
    }
  },

  codeOfConduct: {
    label: 'Code of conduct',
    points: 3,
    check(dir) {
      return existsAny(dir, ['CODE_OF_CONDUCT.md', '.github/CODE_OF_CONDUCT.md', 'docs/CODE_OF_CONDUCT.md']);
    }
  },
};

// TESTING (25 pts)
const testChecks = {
  testDir: {
    label: 'Test directory or test files',
    points: 7,
    check(dir) {
      const hasDirs = existsAny(dir, ['tests', 'test', '__tests__', 'spec', '__spec__']);
      const hasFiles = glob(dir, '*.test.*').length > 0 ||
                       glob(dir, '*.spec.*').length > 0 ||
                       glob(dir, '*_test.*').length > 0;
      return hasDirs || hasFiles;
    }
  },

  testFramework: {
    label: 'Test framework configured',
    points: 6,
    check(dir) {
      const pkg = readJson(path.join(dir, 'package.json'));
      if (pkg) {
        const deps = { ...pkg.dependencies, ...pkg.devDependencies };
        const frameworks = ['jest', 'vitest', 'mocha', 'ava', 'jasmine', '@playwright/test', 'cypress'];
        if (frameworks.some(f => deps[f])) return true;
        if (pkg.scripts && (pkg.scripts.test || pkg.scripts['test:unit'])) return true;
      }
      // Python
      if (existsAny(dir, ['pytest.ini', 'setup.cfg', 'pyproject.toml'])) {
        const cfg = readFile(path.join(dir, 'pyproject.toml')) + readFile(path.join(dir, 'setup.cfg'));
        if (cfg.includes('pytest') || cfg.includes('unittest')) return true;
      }
      // Ruby
      if (existsAny(dir, ['Gemfile', '.rspec', 'spec/'])) return true;
      // Go
      if (glob(dir, '*_test.go').length > 0) return true;
      // Rust
      if (readFile(path.join(dir, 'Cargo.toml')).includes('[dev-dependencies]')) return true;
      return false;
    }
  },

  testScript: {
    label: 'Test script in package.json or Makefile',
    points: 5,
    check(dir) {
      const pkg = readJson(path.join(dir, 'package.json'));
      if (pkg && pkg.scripts && pkg.scripts.test && pkg.scripts.test !== 'echo "Error: no test specified"') {
        return true;
      }
      const makefile = readFile(path.join(dir, 'Makefile'));
      if (makefile.includes('test:') || makefile.includes('test :')) return true;
      return false;
    }
  },

  coverage: {
    label: 'Coverage configured',
    points: 4,
    check(dir) {
      const configs = ['.nycrc', '.nycrc.json', 'jest.config.*', 'vitest.config.*', '.coveragerc', 'codecov.yml', '.codecov.yml'];
      if (existsAny(dir, configs)) return true;
      const pkg = readJson(path.join(dir, 'package.json'));
      if (pkg && (pkg.jest || pkg.c8 || pkg.nyc)) return true;
      return false;
    }
  },

  e2e: {
    label: 'E2E or integration tests',
    points: 3,
    check(dir) {
      return existsAny(dir, ['e2e', 'integration', 'cypress', 'playwright']) ||
             glob(dir, '*.e2e.*').length > 0 ||
             glob(dir, '*.integration.*').length > 0;
    }
  },
};

// CI/CD (20 pts)
const ciChecks = {
  githubActions: {
    label: 'GitHub Actions workflow',
    points: 8,
    check(dir) {
      const wfDir = path.join(dir, '.github', 'workflows');
      if (!exists(wfDir)) return false;
      const files = fs.readdirSync(wfDir).filter(f => f.endsWith('.yml') || f.endsWith('.yaml'));
      return files.length > 0;
    }
  },

  ciConfig: {
    label: 'CI configuration (any provider)',
    points: 6,
    check(dir) {
      return existsAny(dir, [
        '.travis.yml', '.circleci/config.yml', 'Jenkinsfile',
        '.gitlab-ci.yml', 'azure-pipelines.yml', 'bitbucket-pipelines.yml',
        '.buildkite/pipeline.yml', 'Makefile'
      ]);
    }
  },

  releaseWorkflow: {
    label: 'Release / publish workflow',
    points: 3,
    check(dir) {
      const wfDir = path.join(dir, '.github', 'workflows');
      if (!exists(wfDir)) return false;
      const files = fs.readdirSync(wfDir);
      return files.some(f => f.includes('release') || f.includes('publish') || f.includes('deploy'));
    }
  },

  prTemplate: {
    label: 'PR / issue templates',
    points: 3,
    check(dir) {
      return existsAny(dir, [
        '.github/PULL_REQUEST_TEMPLATE.md',
        '.github/pull_request_template.md',
        '.github/ISSUE_TEMPLATE',
        '.github/ISSUE_TEMPLATE.md'
      ]);
    }
  },
};

// SECURITY (20 pts)
const securityChecks = {
  securityPolicy: {
    label: 'SECURITY.md / vulnerability reporting policy',
    points: 6,
    check(dir) {
      return existsAny(dir, ['SECURITY.md', '.github/SECURITY.md', 'docs/SECURITY.md', 'SECURITY']);
    }
  },

  dependabot: {
    label: 'Dependabot / Renovate configured',
    points: 5,
    check(dir) {
      return existsAny(dir, [
        '.github/dependabot.yml',
        '.github/dependabot.yaml',
        'renovate.json',
        '.renovaterc',
        '.renovaterc.json',
      ]);
    }
  },

  noSecrets: {
    label: 'No obvious secrets in repo',
    points: 5,
    check(dir) {
      // Scan common config files for suspicious high-entropy strings
      const suspiciousPatterns = [
        /['"](sk-[a-zA-Z0-9]{20,})['"]/,  // OpenAI-style keys
        /['"](AKIA[0-9A-Z]{16})['"]/,       // AWS access key
        /password\s*=\s*['"][^'"]{8,}['"]/i,
      ];
      const filesToScan = ['package.json', '.env', 'config.json', 'settings.json'];
      for (const f of filesToScan) {
        const content = readFile(path.join(dir, f));
        for (const pattern of suspiciousPatterns) {
          if (pattern.test(content)) return false;
        }
      }
      return true;
    }
  },

  envExample: {
    label: '.env.example (not .env committed)',
    points: 4,
    check(dir) {
      const hasExample = exists(path.join(dir, '.env.example'));
      const envCommitted = exists(path.join(dir, '.env')) &&
        !readFile(path.join(dir, '.gitignore')).includes('.env');
      if (envCommitted) return false;
      return hasExample;
    }
  },
};

// DEPENDENCIES (10 pts)
const depChecks = {
  lockfile: {
    label: 'Lockfile committed',
    points: 4,
    check(dir) {
      return existsAny(dir, ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb',
                              'Gemfile.lock', 'poetry.lock', 'Pipfile.lock', 'go.sum', 'Cargo.lock']);
    }
  },

  gitignore: {
    label: '.gitignore present',
    points: 3,
    check(dir) {
      return exists(path.join(dir, '.gitignore'));
    }
  },

  engines: {
    label: 'Node engine or runtime version specified',
    points: 3,
    check(dir) {
      const pkg = readJson(path.join(dir, 'package.json'));
      if (pkg && pkg.engines && pkg.engines.node) return true;
      if (exists(path.join(dir, '.nvmrc'))) return true;
      if (exists(path.join(dir, '.node-version'))) return true;
      if (exists(path.join(dir, '.python-version'))) return true;
      if (exists(path.join(dir, '.ruby-version'))) return true;
      if (exists(path.join(dir, '.tool-versions'))) return true;
      return false;
    }
  },
};

// ── Scoring ───────────────────────────────────────────────────────────────────

const ALL_DIMENSIONS = [
  { id: 'documentation', label: 'Documentation', icon: '📄', checks: docChecks, max: 25 },
  { id: 'testing',       label: 'Testing',       icon: '🧪', checks: testChecks, max: 25 },
  { id: 'ci',           label: 'CI/CD',          icon: '🔄', checks: ciChecks, max: 20 },
  { id: 'security',     label: 'Security',       icon: '🔒', checks: securityChecks, max: 20 },
  { id: 'dependencies', label: 'Dependencies',   icon: '📦', checks: depChecks, max: 10 },
];

function letterGrade(score) {
  if (score >= 90) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 80) return 'A-';
  if (score >= 77) return 'B+';
  if (score >= 73) return 'B';
  if (score >= 70) return 'B-';
  if (score >= 67) return 'C+';
  if (score >= 63) return 'C';
  if (score >= 60) return 'C-';
  if (score >= 57) return 'D+';
  if (score >= 50) return 'D';
  return 'F';
}

function gradeColor(grade) {
  if (grade.startsWith('A')) return '#22c55e';
  if (grade.startsWith('B')) return '#3b82f6';
  if (grade.startsWith('C')) return '#f59e0b';
  if (grade.startsWith('D')) return '#f97316';
  return '#ef4444';
}

/**
 * Score a repository directory.
 * @param {string} dir - Absolute path to the repo root
 * @returns {Object} Full scoring report
 */
function scoreRepo(dir) {
  const dimensions = [];
  let totalScore = 0;
  let totalMax = 0;

  for (const dim of ALL_DIMENSIONS) {
    const checkResults = [];
    let dimScore = 0;

    for (const [id, check] of Object.entries(dim.checks)) {
      let passed = false;
      let error = null;
      try {
        passed = check.check(dir);
      } catch (e) {
        error = e.message;
      }

      if (passed) dimScore += check.points;

      checkResults.push({
        id,
        label: check.label,
        points: check.points,
        passed,
        error,
      });
    }

    totalScore += dimScore;
    totalMax += dim.max;

    dimensions.push({
      id: dim.id,
      label: dim.label,
      icon: dim.icon,
      score: dimScore,
      max: dim.max,
      percent: Math.round((dimScore / dim.max) * 100),
      checks: checkResults,
    });
  }

  const grade = letterGrade(totalScore);

  return {
    dir,
    score: totalScore,
    max: totalMax,
    percent: Math.round((totalScore / totalMax) * 100),
    grade,
    gradeColor: gradeColor(grade),
    dimensions,
    generatedAt: new Date().toISOString(),
  };
}

module.exports = { scoreRepo, letterGrade, gradeColor, ALL_DIMENSIONS };
