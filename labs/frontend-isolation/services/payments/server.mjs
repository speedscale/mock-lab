// A stand-in for a third-party card processor, the kind of dependency a test
// environment cannot call freely. POST /v1/charges with a card token:
// "tok_visa" succeeds, "tok_declined" is declined.
//
// PORT (default 8083), LATENCY_MS
import http from 'node:http';
import { randomBytes } from 'node:crypto';

const port = Number(process.env.PORT ?? 8083);
const latency = Number(process.env.LATENCY_MS ?? 0);

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

http
  .createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () =>
      setTimeout(() => {
        console.log(`${req.method} ${req.url}`);
        if (req.method === 'GET' && req.url === '/healthz') return send(res, 200, { status: 'ok' });
        if (req.method !== 'POST' || req.url !== '/v1/charges') return send(res, 404, { error: 'not found' });
        if (req.headers.authorization !== 'Bearer sk_test_swagstore') {
          return send(res, 401, { error: { type: 'authentication_error', message: 'Invalid API key' } });
        }
        let charge;
        try {
          charge = JSON.parse(raw || '{}');
        } catch {
          return send(res, 400, { error: { type: 'invalid_request_error', message: 'Body is not JSON' } });
        }
        if (!Number.isInteger(charge.amount) || charge.amount <= 0) {
          return send(res, 400, { error: { type: 'invalid_request_error', message: 'amount must be a positive integer of cents' } });
        }
        if (charge.source === 'tok_declined') {
          return send(res, 402, { error: { type: 'card_error', code: 'card_declined', message: 'Your card was declined.' } });
        }
        send(res, 200, {
          id: `ch_${randomBytes(8).toString('hex')}`,
          amount: charge.amount,
          currency: charge.currency ?? 'usd',
          status: 'succeeded',
          created: Math.floor(Date.now() / 1000),
        });
      }, latency),
    );
  })
  .listen(port, () => console.log(`payments listening on :${port}`));
