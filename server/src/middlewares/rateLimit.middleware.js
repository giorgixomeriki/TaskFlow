const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Render terminates every request at Cloudflare, which sets CF-Connecting-IP
// itself and overwrites any client-supplied value. X-Forwarded-For is only
// appended to, so its first entry can be forged to dodge a limit. Outside
// Render the header means nothing and the socket address is used.
const clientIp = (req) =>
  ipKeyGenerator((process.env.RENDER && req.get('cf-connecting-ip')) || req.ip || 'unknown');

const accountKey = (req) =>
  typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';

const build = ({ limit, keyGenerator }) =>
  rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit,
    keyGenerator,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
  });

// Tight per caller+account, with a looser ceiling per account so that spreading
// guesses over many addresses doesn't help. Only failed attempts count.
const loginLimiters = [
  build({ limit: 10, keyGenerator: (req) => `${clientIp(req)}|${accountKey(req)}` }),
  build({ limit: 100, keyGenerator: (req) => `account|${accountKey(req)}` }),
];

const registerLimiter = build({ limit: 10, keyGenerator: (req) => `register|${clientIp(req)}` });

module.exports = { loginLimiters, registerLimiter };
