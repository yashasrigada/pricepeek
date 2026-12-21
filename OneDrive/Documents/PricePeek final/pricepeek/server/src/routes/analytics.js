import { Router } from 'express';
import mongoose from 'mongoose';
import crypto from 'node:crypto';

const visitSchema = new mongoose.Schema({
  path: String, referrer: String, device: String, ipHash: String,
}, { timestamps: true });
const searchSchema = new mongoose.Schema({ query: String }, { timestamps: true });
export const Visit = mongoose.models.Visit || mongoose.model('Visit', visitSchema);
export const SearchLog = mongoose.models.SearchLog || mongoose.model('SearchLog', searchSchema);
const dbReady = () => mongoose.connection.readyState === 1;
const router = Router();

router.post('/visit', async (req, res) => {
  try {
    if (dbReady()) {
      const ip = req.headers['x-forwarded-for']?.split(',')[0] || req.ip || '';
      await Visit.create({
        path: String(req.body?.path || '/').slice(0, 200),
        referrer: String(req.body?.referrer || '').slice(0, 200),
        device: /mobile|android|iphone/i.test(req.headers['user-agent'] || '') ? 'mobile' : 'desktop',
        ipHash: crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16),
      });
    }
  } catch {}
  res.json({ ok: true });
});

router.get('/stats', async (req, res) => {
  if (!process.env.ANALYTICS_KEY || req.query.key !== process.env.ANALYTICS_KEY)
    return res.status(401).json({ error: 'Wrong analytics key.' });
  if (!dbReady()) return res.status(503).json({ error: 'Database not connected.' });
  const dayAgo = new Date(Date.now() - 864e5), weekAgo = new Date(Date.now() - 7 * 864e5);
  const [totalVisits, visitsToday, visitsWeek, uniqueVisitors, topSearches, devices, recentSearches] = await Promise.all([
    Visit.countDocuments(), Visit.countDocuments({ createdAt: { $gte: dayAgo } }),
    Visit.countDocuments({ createdAt: { $gte: weekAgo } }),
    Visit.distinct('ipHash').then(a => a.length),
    SearchLog.aggregate([{ $group: { _id: '$query', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 10 }]),
    Visit.aggregate([{ $group: { _id: '$device', count: { $sum: 1 } } }]),
    SearchLog.find().sort({ createdAt: -1 }).limit(10).lean(),
  ]);
  res.json({ totalVisits, visitsToday, visitsWeek, uniqueVisitors, devices,
    topSearches: topSearches.map(t => ({ query: t._id, count: t.count })),
    recentSearches: recentSearches.map(s => ({ query: s.query, at: s.createdAt })) });
});
export default router;
