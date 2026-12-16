const prisma = require('../lib/prisma');
const { verifyToken, passwordVersion } = require('../utils/jwt');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No token provided. Please log in.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, name: true, email: true, createdAt: true, password: true },
    });

    if (!user) {
      return res.status(401).json({ message: 'User no longer exists.' });
    }

    if (decoded.pwv !== passwordVersion(user.password)) {
      return res.status(401).json({ message: 'Your session has ended. Please log in again.' });
    }

    const { password: _password, ...safeUser } = user;
    req.user = safeUser;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token. Please log in again.' });
  }
};

module.exports = { authenticate };
