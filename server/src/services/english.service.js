'use strict';

// Bridges TaskFlow's own login to Personal English Coach's session, so a
// TaskFlow user never sees a second "Connect English Coach" login. TaskFlow
// already authenticated the caller (see auth.middleware); this exchanges
// that trust for a PEC session on the one real PEC account, using a shared
// secret that never reaches the browser. See PEC's ServiceLoginCommand for
// the other half of this.
const PEC_BASE_URL = process.env.ENGLISH_SERVICE_URL || 'http://localhost:5080';

// Only these TaskFlow accounts may be bridged into the (single, personal)
// English Coach account. Deny by default: an unset list bridges nobody.
const allowedTaskflowEmails = () =>
  (process.env.ENGLISH_ALLOWED_TASKFLOW_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

const bootstrapEnglishSession = async (user) => {
  const callerEmail = (user && user.email ? String(user.email) : '').trim().toLowerCase();
  if (!callerEmail || !allowedTaskflowEmails().includes(callerEmail)) {
    const err = new Error('This account is not authorized to access English Coach.');
    err.statusCode = 403;
    throw err;
  }

  const serviceKey = process.env.ENGLISH_SERVICE_KEY;
  const accountEmail = process.env.ENGLISH_ACCOUNT_EMAIL;

  if (!serviceKey || !accountEmail) {
    const err = new Error('English Coach bridge is not configured (ENGLISH_SERVICE_KEY / ENGLISH_ACCOUNT_EMAIL missing).');
    err.statusCode = 503;
    throw err;
  }

  let upstreamResponse;
  try {
    upstreamResponse = await fetch(`${PEC_BASE_URL}/api/v1/auth/service-login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Service-Key': serviceKey,
      },
      body: JSON.stringify({ email: accountEmail }),
      // Long enough for a sleeping free-tier instance to wake (~1 min), short
      // enough to answer before Vercel's 120 s proxy limit.
      signal: AbortSignal.timeout(100_000),
    });
  } catch (networkErr) {
    const err = new Error('English Coach service is unreachable.');
    err.statusCode = 502;
    err.cause = networkErr;
    throw err;
  }

  if (!upstreamResponse.ok) {
    const err = new Error('English Coach service rejected the bootstrap request.');
    err.statusCode = 502;
    throw err;
  }

  const body = await upstreamResponse.json();
  // getSetCookie() (Node 19.7+/20+ undici) preserves each Set-Cookie header
  // separately; .get('set-cookie') would fold multiple into one invalid
  // string. PEC's service-login only ever sends the one refresh cookie, but
  // this stays correct if that ever changes.
  const setCookies = typeof upstreamResponse.headers.getSetCookie === 'function'
    ? upstreamResponse.headers.getSetCookie()
    : [upstreamResponse.headers.get('set-cookie')].filter(Boolean);

  return { body, setCookies };
};

module.exports = { bootstrapEnglishSession };
