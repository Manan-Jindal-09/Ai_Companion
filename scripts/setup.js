#!/usr/bin/env node
/**
 * setup.js — First-run setup wizard for AI Voice Companion
 * Run: node scripts/setup.js
 */

const fs   = require('fs');
const path = require('path');

const ROOT     = path.join(__dirname, '..');
const BACKEND  = path.join(ROOT, 'backend');
const FRONTEND = path.join(ROOT, 'frontend');

const GREEN  = '\x1b[32m';
const YELLOW = '\x1b[33m';
const RED    = '\x1b[31m';
const CYAN   = '\x1b[36m';
const BOLD   = '\x1b[1m';
const RESET  = '\x1b[0m';

const log  = (msg) => console.log(`${GREEN}✓${RESET}  ${msg}`);
const warn = (msg) => console.log(`${YELLOW}⚠${RESET}  ${msg}`);
const err  = (msg) => console.log(`${RED}✗${RESET}  ${msg}`);
const info = (msg) => console.log(`${CYAN}→${RESET}  ${msg}`);

console.log(`\n${BOLD}╔════════════════════════════════════════╗${RESET}`);
console.log(`${BOLD}║   AI Voice Companion — Setup Wizard    ║${RESET}`);
console.log(`${BOLD}╚════════════════════════════════════════╝${RESET}\n`);

let issues = 0;

// ── 1. Copy .env files ───────────────────────────────────────────────────────
info('Checking environment files…');

const backendEnv  = path.join(BACKEND, '.env');
const frontendEnv = path.join(FRONTEND, '.env');

if (!fs.existsSync(backendEnv)) {
  fs.copyFileSync(path.join(BACKEND, '.env.example'), backendEnv);
  log('Created backend/.env from .env.example');
  warn('Open backend/.env and fill in your API keys before starting!');
  issues++;
} else {
  log('backend/.env already exists');
}

if (!fs.existsSync(frontendEnv)) {
  fs.copyFileSync(path.join(FRONTEND, '.env.example'), frontendEnv);
  log('Created frontend/.env from .env.example');
} else {
  log('frontend/.env already exists');
}

// ── 2. Validate backend .env has real keys ───────────────────────────────────
console.log('');
info('Validating configuration…');

const envContent = fs.readFileSync(backendEnv, 'utf8');

const checks = [
  { key: 'MONGO_URI',      hint: 'Set to your MongoDB connection string' },
  { key: 'JWT_SECRET',     hint: 'Set a strong random secret (32+ chars)' },
  { key: 'OPENAI_API_KEY', hint: 'Get from https://platform.openai.com/api-keys' },
];

checks.forEach(({ key, hint }) => {
  const line  = envContent.split('\n').find((l) => l.startsWith(key + '='));
  const value = line?.split('=').slice(1).join('=').trim();

  if (!value || value.startsWith('your') || value.startsWith('sk-your') || value.includes('change_in')) {
    warn(`${key} not set — ${hint}`);
    issues++;
  } else {
    log(`${key} is configured`);
  }
});

// ── 3. Create required directories ───────────────────────────────────────────
console.log('');
info('Creating required directories…');

const dirs = [
  path.join(BACKEND, 'uploads/audio'),
  path.join(BACKEND, 'uploads/voice'),
  path.join(ROOT, 'logs'),
];

dirs.forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    log(`Created ${path.relative(ROOT, dir)}/`);
  } else {
    log(`${path.relative(ROOT, dir)}/ exists`);
  }
});

// ── 4. Check node_modules ────────────────────────────────────────────────────
console.log('');
info('Checking dependencies…');

const checkModules = (dir, label) => {
  const nm = path.join(dir, 'node_modules');
  if (!fs.existsSync(nm)) {
    warn(`${label} dependencies not installed — run: cd ${path.relative(ROOT, dir)} && npm install`);
    issues++;
  } else {
    log(`${label} dependencies installed`);
  }
};

checkModules(BACKEND,  'Backend');
checkModules(FRONTEND, 'Frontend');

// ── 5. Summary ───────────────────────────────────────────────────────────────
console.log('');
console.log(`${BOLD}─────────────────────────────────────────${RESET}`);
if (issues === 0) {
  console.log(`\n${GREEN}${BOLD}✅  All checks passed! Ready to start.${RESET}`);
  console.log(`\n   Run: ${CYAN}npm run dev${RESET}\n`);
} else {
  console.log(`\n${YELLOW}${BOLD}⚠   ${issues} issue(s) need attention before starting.${RESET}`);
  console.log('\n   Steps to complete:');
  console.log(`   1. Edit ${CYAN}backend/.env${RESET} with your real API keys`);
  console.log(`   2. Run ${CYAN}npm run install:all${RESET} if deps are missing`);
  console.log(`   3. Run ${CYAN}npm run dev${RESET} to start both services\n`);
}

console.log(`${BOLD}Quick start:${RESET}`);
console.log(`  Backend:  ${CYAN}http://localhost:5000${RESET}`);
console.log(`  Frontend: ${CYAN}http://localhost:3000${RESET}`);
console.log(`  Health:   ${CYAN}http://localhost:5000/health${RESET}\n`);
