import { Router } from 'express';
import mongoose from 'mongoose';
import { SearchLog } from './analytics.js';
const router = Router();
const cache = new Map(); // query -> {at, data}; saves API credits
const CacheEntry = mongoose.models.CacheEntry || mongoose.model('CacheEntry', new mongoose.Schema({ q: { type: String, unique: true }, data: Object, at: Date }));
async function getCache(q) {
  const hit = cache.get(q);
  if (hit) return hit;
  if (mongoose.connection.readyState === 1) {
    const doc = await CacheEntry.findOne({ q }).lean().catch(() => null);
    if (doc) { const e = { at: new Date(doc.at).getTime(), data: doc.data }; cache.set(q, e); return e; }
  }
  return null;
}
async function setCache(q, data) {
  cache.set(q, { at: Date.now(), data });
  if (mongoose.connection.readyState === 1) await CacheEntry.updateOne({ q }, { q, data, at: new Date() }, { upsert: true }).catch(() => {});
}
const PLATFORMS = ['Amazon', 'Flipkart', 'Myntra', 'Nykaa', 'Meesho'];
const APISH = { Amazon: 'amazon', Flipkart: 'flipkart', Myntra: 'myntra', Nykaa: 'nykaa', Meesho: 'meesho' };
// Default location: Amaravati, Andhra Pradesh (near VIT-AP). Prices can vary by location.
const LAT = process.env.DEFAULT_LAT || '16.5131';
const LON = process.env.DEFAULT_LON || '80.5165';

function mapProduct(p, platform, i) {
  const price = p.offer_price ?? p.price_value ?? p.price ?? p.selling_price ?? p.discounted_price;
  const title = p.name ?? p.title ?? p.product_name;
  const url = p.deeplink ?? p.url ?? p.link ?? p.product_url;
  const image = p.image ?? p.image_url ?? (Array.isArray(p.images) ? p.images[0] : null);
  if (!title || !price) return null;
  return {
    id: `${platform}-${p.id ?? p.product_id ?? i}`,
    title, price: Number(price), mrp: (p.mrp ?? p.list_price_value ?? p.original_price) ? Number(p.mrp ?? p.list_price_value ?? p.original_price) : null,
    currency: 'INR', retailer: platform, url: url || null, image: image || null,
    rating: p.rating ?? null, inStock: p.in_stock ?? p.available ?? null,
  };
}

router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Type a product name first.' });
  const key = process.env.APISH_KEY; const qcKey = process.env.QUICKCOMMERCE_API_KEY;
  if (!key && !qcKey) return res.status(503).json({ error: 'Live search is not connected yet.' });
  const hit = await getCache(q.toLowerCase());
  if (hit && Date.now() - hit.at < 24 * 60 * 60 * 1000) return res.json({ ...hit.data, cached: true });
  try {
    const results = await Promise.allSettled(PLATFORMS.map(async platform => {
      if (key) {
        const extra = platform === 'Amazon' ? '&domain=amazon.in' : '';
        const r = await fetch(`https://api.api.sh/${APISH[platform]}/v1/search?q=${encodeURIComponent(q)}${extra}`, { headers: { 'x-api-key': key } });
        if (r.ok) { const data = await r.json(); const products = data?.products || data?.data?.products || data?.results || data?.data || []; const mapped = (Array.isArray(products) ? products : []).map((p, i) => mapProduct(p, platform, i)).filter(Boolean); if (mapped.length) return mapped; }
      }
      if (!qcKey) throw new Error(platform);
      const url = `https://api.quickcommerceapi.com/v1/search?q=${encodeURIComponent(q)}&platform=${platform}&lat=${LAT}&lon=${LON}`;
      const r = await fetch(url, { headers: { 'X-API-Key': qcKey } });
      if (!r.ok) throw new Error(platform);
      const data = await r.json();
      const products = data?.data?.products || data?.products || data?.data || [];
      return (Array.isArray(products) ? products : []).map((p, i) => mapProduct(p, platform, i)).filter(Boolean);
    }));
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const accessoryWords = ['case','cover','charger','cable','protector','glass','strap','stand','holder','skin','pouch','adapter','bag','sleeve','mouse','keyboard'];
    const wantsAccessory = words.some(w => accessoryWords.includes(w));
    const score = l => {
      const t = l.title.toLowerCase();
      let s = words.filter(w => t.includes(w)).length * 20;
      if (words.every(w => t.includes(w))) s += 30;
      if (!wantsAccessory && accessoryWords.some(w => t.includes(w))) s -= 40;
      return s;
    };
    // Exact related items only: every search word must appear in title.
    let all = results.flatMap(r => r.status === 'fulfilled' ? r.value : [])
      .filter(l => words.every(w => l.title.toLowerCase().includes(w)))
      .filter(l => wantsAccessory || !accessoryWords.some(w => l.title.toLowerCase().includes(w)));
    if (!all.length) all = results.flatMap(r => r.status === 'fulfilled' ? r.value : []).filter(l => words.some(w => l.title.toLowerCase().includes(w)));
    all.sort((a, b) => score(b) - score(a) || a.price - b.price);
    // Best exact result from each platform first, cheapest among those first; then rest by relevance.
    const seen = new Set(); const firsts = []; const rest = [];
    for (const l of all) { if (!seen.has(l.retailer)) { seen.add(l.retailer); firsts.push(l); } else rest.push(l); }
    const listings = [...firsts.sort((a, b) => a.price - b.price), ...rest].slice(0, 30);
    const platformsChecked = PLATFORMS.filter((_, i) => results[i].status === 'fulfilled');
    if (!listings.length) {
      if (hit) return res.json({ ...hit.data, cached: true, stale: true });
      return res.status(502).json({ error: 'Live search credits are over for now. Popular searches still work; try again later.' });
    }
    const out = { query: q, listings, platformsChecked, checkedAt: new Date().toISOString(), cached: false };
    if (mongoose.connection.readyState === 1) SearchLog.create({ query: q.toLowerCase() }).catch(() => {});
    await setCache(q.toLowerCase(), out);
    res.json(out);
  } catch { res.status(502).json({ error: 'Live price service could not answer right now. Try again in a minute.' }); }
});
export default router;