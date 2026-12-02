// Regenerates packages/shared/src/db-types.ts from the local Supabase database.
// Writes to a temp file first, so a failed run never leaves the types file empty.
import { execFileSync } from 'node:child_process';
import { renameSync, statSync, writeFileSync } from 'node:fs';

const target = 'packages/shared/src/db-types.ts';
const temp = `${target}.tmp`;

const output = execFileSync('supabase', ['gen', 'types', 'typescript', '--local', '--schema', 'public'], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
  stdio: ['ignore', 'pipe', 'inherit'],
});
if (!output.includes('export type Database')) {
  console.error('Type generation returned no types; keeping the existing file.');
  process.exit(1);
}
writeFileSync(temp, output);
renameSync(temp, target);
console.log(`Wrote ${target} (${statSync(target).size} bytes)`);
