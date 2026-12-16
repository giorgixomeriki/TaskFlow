'use strict';

const { bootstrapEnglishSession } = require('../services/english.service');

const bootstrap = async (req, res, next) => {
  try {
    const { body, setCookies } = await bootstrapEnglishSession(req.user);
    for (const cookie of setCookies) {
      res.append('Set-Cookie', cookie);
    }
    res.json(body);
  } catch (err) { next(err); }
};

module.exports = { bootstrap };
