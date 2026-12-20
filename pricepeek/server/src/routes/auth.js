import { Router } from 'express';
import crypto from 'node:crypto';

// Demo auth store. For production, move users to MongoDB and use a maintained auth library.
const users = new Map();
const secret = process.env.JWT_SECRET || 'pricepeek-dev-secret-change-me';
const hash = (password, salt) => crypto.scryptSync(password, salt, 64).toString('hex');
function sign(payload) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 7 * 864e5 })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}
export function requireAuth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const [body, sig] = token.split('.');
  if (!body || sig !== crypto.createHmac('sha256', secret).update(body).digest('base64url')) return res.status(401).json({ error: 'Please log in' });
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (payload.exp < Date.now()) return res.status(401).json({ error: 'Session expired, please log in again' });
  req.user = users.get(payload.email);
  if (!req.user) return res.status(401).json({ error: 'User not found' });
  next();
}
const router = Router();
router.post('/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || password.length < 6) return res.status(400).json({ error: 'Name, email and a password of at least 6 characters are required' });
  const key = email.toLowerCase();
  if (users.has(key)) return res.status(409).json({ error: 'Account already exists. Please log in.' });
  const salt = crypto.randomBytes(16).toString('hex');
  const user = { name, email: key, salt, passwordHash: hash(password, salt), wishlist: [], alerts: {} };
  users.set(key, user);
  res.status(201).json({ token: sign({ email: key }), user: { name, email: key }, wishlist: [], alerts: {} });
});
router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = users.get((email || '').toLowerCase());
  if (!user || hash(password || '', user.salt) !== user.passwordHash) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: sign({ email: user.email }), user: { name: user.name, email: user.email }, wishlist: user.wishlist, alerts: user.alerts });
});
router.get('/me', requireAuth, (req, res) => res.json({ user: { name: req.user.name, email: req.user.email }, wishlist: req.user.wishlist, alerts: req.user.alerts }));
router.put('/me/wishlist', requireAuth, (req, res) => {
  req.user.wishlist = Array.isArray(req.body.wishlist) ? req.body.wishlist : [];
  req.user.alerts = req.body.alerts && typeof req.body.alerts === 'object' ? req.body.alerts : {};
  res.json({ wishlist: req.user.wishlist, alerts: req.user.alerts });
});
export default router;
