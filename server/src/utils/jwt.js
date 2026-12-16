const crypto = require('crypto');
const jwt = require('jsonwebtoken');

// Short fingerprint of the stored password hash. Carried in every token and
// compared on every request, so changing a password ends all older sessions.
const passwordVersion = (passwordHash) =>
  crypto.createHash('sha256').update(passwordHash).digest('base64url').slice(0, 16);

const generateToken = (userId, passwordHash) => {
  return jwt.sign({ userId, pwv: passwordVersion(passwordHash) }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
};

const verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

module.exports = { passwordVersion, generateToken, verifyToken };
