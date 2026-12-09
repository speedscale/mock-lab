// Starts the whole store on this machine, each service with a coloured prefix:
//
//   web       http://localhost:4173          (Node, serves the built React app)
//   gateway   http://api.localtest.me:8080   (Node)
//   catalog   http://localhost:8081          (Go)
//   orders    http://localhost:8082          (Python)
//   payments  http://localhost:8083          (Node, a stand-in third-party processor)
//
// ONLY=web,gateway starts a subset. Each service reads its own knobs from the
// environment, such as BUGS for web and API_CHANGE or LATENCY_MS for catalog.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const services = [
  { name: 'catalog', color: 33, cwd: 'services/catalog', cmd: 'go', args: ['run', '-buildvcs=false', '.'], env: { GOWORK: 'off' } },
  { name: 'payments', color: 35, cwd: 'services/payments', cmd: 'node', args: ['server.mjs'] },
  { name: 'orders', color: 36, cwd: 'services/orders', cmd: 'python3', args: ['server.py'] },
  { name: 'gateway', color: 32, cwd: 'services/gateway', cmd: 'node', args: ['server.mjs'] },
  { name: 'web', color: 34, cwd: 'web', cmd: 'node', args: ['serve.mjs'] },
];
const only = process.env.ONLY?.split(',');
const children = [];

for (const s of services.filter((s) => !only || only.includes(s.name))) {
  const child = spawn(s.cmd, s.args, { cwd: `${root}/${s.cwd}`, env: { ...process.env, ...s.env } });
  const prefix = `\x1b[${s.color}m${s.name.padEnd(8)}\x1b[0m`;
  for (const stream of [child.stdout, child.stderr]) {
    let buf = '';
    stream.on('data', (d) => {
      buf += d;
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) console.log(`${prefix} ${line}`);
    });
  }
  child.on('exit', (code) => console.log(`${prefix} exited (${code})`));
  children.push(child);
}

const stop = () => {
  for (const c of children) c.kill();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
