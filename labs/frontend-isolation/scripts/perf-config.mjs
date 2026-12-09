// Writes the performance test config, recorded-perf, from the isolation test
// config that `proxymock journeys record` wrote. It keeps the recording's
// pinned clock and random seed, scans every page for accessibility problems,
// and adds web-vitals and accessibility budgets to the isolation goals.
import { readFileSync, writeFileSync } from 'node:fs';

const dir = 'proxymock/testconfigs';
const config = JSON.parse(readFileSync(`${dir}/recorded-isolation.json`, 'utf8'));

config.id = 'recorded-perf';
config.generator.browser.accessibility = { scan: true };
config.rules.push(
  // Google's "good" thresholds for Largest Contentful Paint and Cumulative Layout Shift.
  { action: 'ALERT', metricName: 'browserLcpP95', type: 'TOO_HIGH', value: 2500 },
  { action: 'ALERT', metricName: 'browserClsP95', type: 'TOO_HIGH', value: 0.1 },
  { action: 'ALERT', metricName: 'browserA11yCriticalCount', type: 'TOO_HIGH', value: 0 },
);

writeFileSync(`${dir}/recorded-perf.json`, `${JSON.stringify(config, null, 2)}\n`);
console.log(`Wrote ${dir}/recorded-perf.json`);
