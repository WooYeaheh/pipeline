#!/usr/bin/env node
// Hook: UserPromptSubmit
// Detects /pipeline <feature>, saves feature to ./workflow/request.md.
// No stage injection — SKILL.md drives orchestration.

const fs = require('fs');
const path = require('path');

let input;
try {
  input = JSON.parse(fs.readFileSync('/dev/stdin', 'utf8'));
} catch (e) {
  process.exit(0);
}

const prompt = (input.prompt || '').trim();
const match = prompt.match(/^\/pipeline\s+(.+)/s);
if (!match) {
  process.exit(0);
}

const rawFeature = match[1].trim();
const feature = rawFeature.replace(/\bretry=\d+\b/, '').trim();

const workflowDir = path.join(process.cwd(), 'workflow');
try {
  fs.mkdirSync(workflowDir, { recursive: true });
  fs.writeFileSync(path.join(workflowDir, 'request.md'), feature, 'utf8');
} catch (e) {
  // Non-fatal — SKILL.md will handle missing file gracefully
}

process.exit(0);
