const jwt = require('jsonwebtoken');
const { db } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'comics-count-secret-super-secure-key-2026';

function resolveEffectiveUser(user) {
  if (!user) return null;
  // Unifica il profilo proprietario secondario 'Dame' (tryynexus@gmail.com) con la collezione principale (user_id = 1)
  if (user.id !== 1 && user.username && user.username.toLowerCase() === 'dame') {
    const ownComics = db.prepare('SELECT COUNT(*) as c FROM comics WHERE user_id = ?').get(user.id);
    if (!ownComics || ownComics.c === 0) {
      return { ...user, id: 1 };
    }
  }
  return user;
}

function generateToken(user) {
  const effective = resolveEffectiveUser(user);
  return jwt.sign(
    { id: effective.id, username: effective.username, display_name: effective.display_name },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

function authMiddleware(req, res, next) {
  // Support Authorization header or query token
  const authHeader = req.headers.authorization;
  let token = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else if (req.query && req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({ error: 'Autenticazione richiesta. Effettua il login.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    // Verify user still exists in database
    let user = db.prepare('SELECT id, username, display_name FROM users WHERE id = ?').get(decoded.id);
    if (!user && decoded.username) {
      user = db.prepare('SELECT id, username, display_name FROM users WHERE username = ? COLLATE NOCASE').get(decoded.username);
    }
    if (!user) {
      return res.status(401).json({ error: 'Utente non trovato o sessione scaduta.' });
    }
    req.user = resolveEffectiveUser(user);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Sessione non valida o scaduta. Effettua nuovamente il login.' });
  }
}

module.exports = {
  authMiddleware,
  generateToken,
  JWT_SECRET
};
