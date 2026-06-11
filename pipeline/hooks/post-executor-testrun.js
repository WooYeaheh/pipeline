#!/usr/bin/env node
// Hook: PostToolUse — matcher: Write
// Watches for code_review.md write. If Verdict: APPROVE, reads test.sh and
// injects instruction to run it via Bash. REVISE or non-matching writes: silent pass.

const fs = require('fs');
const path = require('path');

let input;
try {
  input = JSON.parse(fs.readFileSync('/dev/stdin', 'utf8'));
} catch (e) {
  process.exit(0);
}

const filePath = input.tool_input?.file_path || '';
if (!filePath.endsWith('code_review.md')) {
  process.exit(0);
}

const content = input.tool_input?.content || '';
const lastLine = content.trimEnd().split('\n').pop().trim();

if (lastLine !== 'Verdict: APPROVE') {
  process.exit(0);
}

const testShPath = path.join(path.dirname(filePath), '..', 'scripts', 'test.sh');
const resolvedTestSh = path.resolve(testShPath);

let testCmd = `bash ${resolvedTestSh}`;
try {
  const testShContent = fs.readFileSync(resolvedTestSh, 'utf8').trim();
  if (testShContent) {
    testCmd = `bash ${resolvedTestSh}`;
  }
} catch (e) {
  // test.sh not found — use generic fallback
  testCmd = 'bash ./workflow/scripts/test.sh';
}

const instruction = `[PIPELINE — Stage 5: Test Run]

code_review.md written with Verdict: APPROVE.
Run tests NOW using the Bash tool:

\`\`\`
${testCmd}
\`\`\`

After Bash returns:
- Exit 0 → pipeline complete. Report success to user.
- Exit non-0 → write full output to \`./workflow/error_log.md\`. Delete \`./workflow/code_review.md\`. Check retry count vs maxRetry. If retries remain → Stage 4 (re-spawn pipeline-executor). If exhausted → report failure, leave files on disk.`;

process.stdout.write(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: 'PostToolUse',
    additionalContext: instruction,
  },
}));
