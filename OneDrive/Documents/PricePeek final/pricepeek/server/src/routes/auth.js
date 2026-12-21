import { Router } from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';

// Users are stored in MongoDB when MONGODB_URI is set (production).
// Without a database, an in-memory fallback keeps local development working.
const memoryUsers = new Map();
const secret = process.env.JWT_SECRET || 'pricepeek-dev-secret-change-me';
const hash = (password, salt) => crypto.scryptSync(password, salt, 64).toString('hex');
const dbReady = () => mongoose.connection.readyState === 1;
function sign(payload) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 7 * 864e5 })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}
async function findUser(email) {
  if (dbReady()) return User.findOne({ email });
  return memoryUsers.get(email) || null;
}
export async function requireAuth(req, res, next) {
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    const [body, sig] = token.split('.');
    if (!body || sig !== crypto.createHmac('sha256', secret).update(body).digest('base64url')) return res.status(401).json({ error: 'Please log in' });
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (payload.exp < Date.now()) return res.status(401).json({ error: 'Session expired, please log in again' });
    req.user = await findUser(payload.email);
    if (!req.user) return res.status(401).json({ error: 'User not found' });
    next();
  } catch { res.status(401).json({ error: 'Please log in' }); }
}
const router = Router();
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password || password.length < 6) return res.status(400).json({ error: 'Name, email and a password of at least 6 characters are required' });
    const key = email.toLowerCase();
    if (await findUser(key)) return res.status(409).json({ error: 'Account already exists. Please log in.' });
    const salt = crypto.randomBytes(16).toString('hex');
    const data = { name, email: key, salt, passwordHash: hash(password, salt), wishlist: [], alerts: {} };
    if (dbReady()) await User.create(data); else memoryUsers.set(key, data);
    res.status(201).json({ token: sign({ email: key }), user: { name, email: key }, wishlist: [], alerts: {} });
  } catch { res.status(500).json({ error: 'Could not create account. Try again.' }); }
});
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const user = await findUser((email || '').toLowerCase());
    if (!user || hash(password || '', user.salt) !== user.passwordHash) return res.status(401).json({ error: 'Wrong email or password' });
    res.json({ token: sign({ email: user.email }), user: { name: user.name, email: user.email }, wishlist: user.wishlist, alerts: user.alerts });
  } catch { res.status(500).json({ error: 'Could not log in. Try again.' }); }
});
router.get('/me', requireAuth, (req, res) => res.json({ user: { name: req.user.name, email: req.user.email }, wishlist: req.user.wishlist, alerts: req.user.alerts }));
router.put('/me/wishlist', requireAuth, async (req, res) => {
  try {
    req.user.wishlist = Array.isArray(req.body.wishlist) ? req.body.wishlist : [];
    req.user.alerts = req.body.alerts && typeof req.body.alerts === 'object' ? req.body.alerts : {};
    if (dbReady() && req.user.save) { req.user.markModified('alerts'); await req.user.save(); }
    res.json({ wishlist: req.user.wishlist, alerts: req.user.alerts });
  } catch { res.status(500).json({ error: 'Could not save wishlist.' }); }
});
export default router;
