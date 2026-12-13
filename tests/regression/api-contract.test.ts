import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

async function checkServerUp(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/api/health`, { signal: AbortSignal.timeout(2500) });
    return res.ok;
  } catch {
    return false;
  }
}

describe('Live HTTP Security & Route Protection Regression Suite', () => {
  it('blocks unauthenticated and forged-demo-cookie requests across all private API routes with 401 (SEC-03)', async (t) => {
    if (!(await checkServerUp())) {
      t.skip(`Local server not listening on ${BASE_URL}`);
      return;
    }

    const endpoints = ['/api/expenses', '/api/payables', '/api/loans', '/api/assets', '/api/notifications'];
    for (const ep of endpoints) {
      const anonRes = await fetch(`${BASE_URL}${ep}`, { redirect: 'manual' });
      assert.equal(anonRes.status, 401, `Expected 401 for anonymous GET ${ep}`);

      const demoRes = await fetch(`${BASE_URL}${ep}`, {
        headers: { Cookie: 'sovereign_demo_session=true' },
        redirect: 'manual',
      });
      assert.equal(demoRes.status, 401, `Expected 401 when forging demo cookie on ${ep}`);
    }
  });

  it('allows public /release-notes access and redirects anonymous / to /login (DEF-08)', async (t) => {
    if (!(await checkServerUp())) {
      t.skip(`Local server not listening on ${BASE_URL}`);
      return;
    }

    const releaseRes = await fetch(`${BASE_URL}/release-notes`, { redirect: 'manual' });
    assert.equal(releaseRes.status, 200);

    const rootRes = await fetch(`${BASE_URL}/`, { redirect: 'manual' });
    assert.ok(rootRes.status === 307 || rootRes.status === 302);
    assert.match(rootRes.headers.get('location') || '', /\/login$/);
    assert.match(rootRes.headers.get('cache-control') || '', /no-store/i);
  });

  it('blocks open redirects and unverified otp_expired confirmation bypass on /auth/callback (DEF-09 / DEF-18)', async (t) => {
    if (!(await checkServerUp())) {
      t.skip(`Local server not listening on ${BASE_URL}`);
      return;
    }

    const redirectTest = await fetch(`${BASE_URL}/auth/callback?next=//evil.example.com`, { redirect: 'manual' });
    const loc1 = redirectTest.headers.get('location') || '';
    assert.equal(loc1.includes('evil.example.com'), false);

    const otpExpired = await fetch(`${BASE_URL}/auth/callback?error_code=otp_expired`, { redirect: 'manual' });
    const loc2 = otpExpired.headers.get('location') || '';
    assert.equal(loc2.includes('verified=true'), false);
    assert.match(loc2, /error=otp_expired/);
  });

  it('attaches strict CSP, nosniff, and X-Frame-Options headers (SEC-06)', async (t) => {
    if (!(await checkServerUp())) {
      t.skip(`Local server not listening on ${BASE_URL}`);
      return;
    }

    const res = await fetch(`${BASE_URL}/login`);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.ok(res.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"));
  });
});
