import { Router } from 'express';
const router = Router();
const cache = new Map(); // query -> {at, data}; saves API credits
router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Type a product name first.' });
  const key = process.env.FINDCHEAP_API_KEY;
  if (!key) return res.status(503).json({ error: 'Live search is not connected yet. Add FINDCHEAP_API_KEY to enable it.' });
  const hit = cache.get(q.toLowerCase());
  if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000) return res.json({ ...hit.data, cached: true });
  try {
    const r = await fetch('https://api.findcheap.ai/v1/products/search', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: q, market: 'IN', objective: `${q}, new, at the lowest price from any store that sells in India.` }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ error: 'Live price service could not answer right now. Try again in a minute.' });
    const listings = (data.listings || []).map((l, i) => ({
      id: `live-${i}`, title: l.title, price: l.price, currency: l.currency || 'INR',
      retailer: l.retailer, url: l.url, image: l.image || l.image_url || null,
    })).filter(l => l.title && l.price && l.url);
    const out = { query: q, listings, checkedAt: new Date().toISOString(), cached: false };
    cache.set(q.toLowerCase(), { at: Date.now(), data: out });
    res.json(out);
  } catch { res.status(502).json({ error: 'Live price service could not answer right now. Try again in a minute.' }); }
});
export default router;
