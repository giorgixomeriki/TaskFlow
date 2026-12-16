const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { loginLimiters, registerLimiter } = require('../middlewares/rateLimit.middleware');

// Public sign-up is closed in production unless explicitly re-enabled, so a
// public deployment can't be used to create accounts that would then reach
// the owner's personal data (e.g. via the English Coach bridge).
const registrationEnabled = () => {
  const flag = process.env.ALLOW_REGISTRATION;
  if (flag !== undefined) return flag === 'true';
  return process.env.NODE_ENV !== 'production';
};

router.post('/register', registerLimiter, (req, res, next) => {
  if (!registrationEnabled()) {
    return res.status(403).json({ message: 'Registration is disabled.' });
  }
  return authController.register(req, res, next);
});
router.post('/login', ...loginLimiters, authController.login);
router.get('/me', authenticate, authController.me);

module.exports = router;
