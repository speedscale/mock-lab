// Turns a snapshot of the gateway, recorded by its sidecar in a cluster, into
// mocks a browser replay can answer the frontend from, and writes a test
// config with the browser's clock pinned to the snapshot.
//
//   node scripts/browser-mocks.mjs <pulled snapshot directory>
//
// The sidecar records the browser's calls as the gateway's inbound traffic. A
// browser replay answers only outbound calls, so each inbound call is written
// again as outbound, under proxymock/staging-browser-mocks. CORS preflights
// are left out: the mock server answers those itself. (proxymock journeys
// explore and heal already do this conversion; replay does not yet.)
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const snapshot = process.argv[2];
if (!snapshot) {
  console.error('usage: node scripts/browser-mocks.mjs <pulled snapshot directory>');
  process.exit(2);
}

const out = 'proxymock/staging-browser-mocks/gateway_8080';
rmSync('proxymock/staging-browser-mocks', { recursive: true, force: true });
mkdirSync(out, { recursive: true });

let written = 0;
let earliest;
for (const dir of readdirSync(snapshot, { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  for (const name of readdirSync(join(snapshot, dir.name))) {
    if (!name.endsWith('.md')) continue;
    const file = join(snapshot, dir.name, name);
    const text = readFileSync(file, 'utf8');
    if (!/\ndirection: IN\n/.test(text)) continue;
    const request = text.split('\n')[2] ?? '';
    if (!/^[A-Z]+ http:\/\/gateway:8080\//.test(request) || request.startsWith('OPTIONS ')) continue;
    const ts = text.match(/"ts":"([^"]+)"/)?.[1];
    if (ts && (!earliest || ts < earliest)) earliest = ts;
    const outbound = text.replace('\ndirection: IN\n', '\ndirection: OUT\n').replace('"direction":"IN"', '"direction":"OUT"');
    writeFileSync(join(out, basename(file)), outbound);
    written++;
  }
}
if (written === 0) {
  console.error(`no inbound calls to http://gateway:8080 in ${snapshot}`);
  process.exit(1);
}

// The clock the shoppers saw, to the second, so the deal countdown and the
// delivery date render as they did in staging.
const config = JSON.parse(readFileSync('proxymock/testconfigs/recorded-isolation.json', 'utf8'));
config.id = 'staging-isolation';
const isolation = config.generator.browser.isolation;
isolation.clockTime = `${earliest.slice(0, 19)}Z`;
isolation.recordedBaseUrl = 'http://web:8080';
delete isolation.randomSeed;
// Chromium needs more than the generator's default CPU to load pages in time.
config.cluster.generatorResources = { requests: { cpu: '500m', memory: '512Mi' }, limits: { cpu: '2', memory: '2Gi' } };
writeFileSync('proxymock/testconfigs/staging-isolation.json', `${JSON.stringify(config, null, 2)}\n`);

console.log(`Wrote ${written} calls to ${out}`);
console.log(`Wrote proxymock/testconfigs/staging-isolation.json (clock ${isolation.clockTime})`);
