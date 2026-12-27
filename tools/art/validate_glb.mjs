// Runs the Khronos glTF validator over GLB files. Errors and warnings both fail: a warning here is a file some engine will read differently.
//   node tools/art/validate_glb.mjs a.glb b.glb
import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';
import validator from 'gltf-validator';

// Shapes without textures or materials are what collision files are, and unused layouts there are harmless.
const FINE = new Set(['UNUSED_OBJECT']);
let bad = 0;
const files = process.argv.slice(2);
for (const file of files) {
  const report = await validator.validateBytes(new Uint8Array(await readFile(file)), { uri: file, maxIssues: 50 });
  const issues = report.issues.messages.filter((m) => m.severity < 2 && !FINE.has(m.code));
  if (issues.length) {
    bad += 1;
    console.log(`${relative('.', file)}: ${issues.length} fault(s)`);
    for (const m of issues.slice(0, 6)) console.log(`    ${m.code} ${m.pointer ?? ''} ${m.message}`);
  }
}
console.log(`glTF validator ${validator.version()}: ${files.length - bad} of ${files.length} files clean`);
process.exit(bad ? 1 : 0);
