import { Router } from 'express';
import mongoose from 'mongoose';
import { SearchLog } from './analytics.js';
import User from '../models/User.js';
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
const Catalogue = mongoose.models.Catalogue || mongoose.model('Catalogue', new mongoose.Schema({ key:{type:String,unique:true}, title:String, image:String, offers:Array, history:Array, updatedAt:Date, views:{type:Number,default:0} }));
const MissingQuery = mongoose.models.MissingQuery || mongoose.model('MissingQuery', new mongoose.Schema({query:{type:String,index:true},count:{type:Number,default:1}},{timestamps:true}));
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Email price alerts via Brevo (free tier). Needs BREVO_API_KEY + ALERT_FROM_EMAIL
// (a sender verified in Brevo) in Render env. Runs only on fresh search results,
// so cached/catalogue searches never re-send. One email per alert per 24 hours.
async function checkPriceAlerts(listings) {
  const apiKey = process.env.BREVO_API_KEY, from = process.env.ALERT_FROM_EMAIL;
  if (!apiKey || !from || mongoose.connection.readyState !== 1 || !listings?.length) return;
  const words = t => new Set(String(t || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2));
  const users = await User.find({}).limit(500).catch(() => []);
  for (const user of users) {
    let changed = false;
    for (const [id, a] of Object.entries(user.alerts || {})) {
      if (!a || typeof a !== 'object' || !a.target || !a.title) continue;
      if (a.lastEmailedAt && Date.now() - new Date(a.lastEmailedAt).getTime() < 24 * 60 * 60 * 1000) continue;
      const want = words(a.title);
      const hit = listings.filter(l => l.price <= a.target && (!a.retailer || l.retailer === a.retailer))
        .find(l => l.id === id || [...words(l.title)].filter(w => want.has(w)).length >= 3);
      if (!hit || hit.price === a.lastEmailedPrice) continue;
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': apiKey, 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: 'PricePeek', email: from },
          to: [{ email: user.email, name: user.name || '' }],
          subject: `🔔 Price dropped: ${hit.title.slice(0, 60)} — ₹${hit.price.toLocaleString('en-IN')}`,
          htmlContent: `<p>Hi ${esc(user.name || 'there')},</p><p><strong>${esc(hit.title)}</strong> is now <strong>₹${hit.price.toLocaleString('en-IN')}</strong> on ${esc(hit.retailer)} — below your alert of ₹${Number(a.target).toLocaleString('en-IN')}.</p>${hit.url ? `<p><a href="${esc(hit.url)}">View deal →</a></p>` : ''}<p>Prices can change, confirm on the store page before buying.</p><p>— PricePeek</p>`,
        }),
      }).catch(() => null);
      if (r && r.ok) { user.alerts[id] = { ...a, lastEmailedPrice: hit.price, lastEmailedAt: new Date().toISOString() }; changed = true; }
    }
    if (changed) { user.markModified('alerts'); await user.save().catch(() => {}); }
  }
}
async function saveCatalogue(listings){
  if (mongoose.connection.readyState!==1 || !listings?.length) return;
  const now=new Date();
  for (const l of listings.slice(0,30)){
    const key=(l.title||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean).slice(0,6).join(' ');
    if(!key) continue;
    const existing=await Catalogue.findOne({key}).lean().catch(()=>null);
    const offers=[...(existing?.offers||[]).filter(o=>o.retailer!==l.retailer),l];
    await Catalogue.updateOne({key},{$set:{title:l.title,image:l.image,updatedAt:now,offers},$push:{history:{price:l.price,retailer:l.retailer,at:now}}},{upsert:true}).catch(()=>{});
  }
}
async function searchCatalogue(q){
  if (mongoose.connection.readyState!==1) return null;
  const words=q.toLowerCase().split(/\s+/).filter(w=>w.length>1);
  if(!words.length) return null;
  const docs=await Catalogue.find({title:new RegExp(words[0],'i')}).limit(50).lean().catch(()=>[]);
  const listings=[];
  const SYN={sneakers:['shoes','sneaker','running'],sneaker:['shoes','sneakers'],shoes:['shoe','shoes','sneaker','sneakers'],mobile:['mobile','phone','smartphone','galaxy','iphone'],phone:['phone','mobile','smartphone','galaxy','iphone'],earbuds:['earbuds','earbud','headphone','headset','airpods'],headphones:['headphone','headphones','headset','earbuds'],kurti:['kurti','kurta','ethnic'],sunscreen:['sunscreen','spf','sunblock'],watch:['watch','smartwatch'],smartwatch:['smartwatch','watch'],laptop:['laptop','notebook','macbook'],tv:['tv','television'],fridge:['fridge','refrigerator'],lipstick:['lipstick','lip'],shampoo:['shampoo'],perfume:['perfume','fragrance','deo','deodorant']};
  const lev1=(a,b)=>{if(Math.abs(a.length-b.length)>1)return false;let d=0,i=0,j=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;}else{d++;if(d>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}}}return d+Math.abs(a.length-b.length)<=1;};
  for(const d of docs){ const clean=d.title.toLowerCase().replace(/\d+\.\d+/g,' '); const tokens=clean.split(/[^a-z0-9]+/).filter(Boolean); const match=w=>/^\d+$/.test(w)?tokens.includes(w):(SYN[w]||[w]).some(x=>clean.includes(x))||tokens.some(t=>t.startsWith(w)||(w.length>=5&&lev1(t,w))); if(words.every(match)) listings.push(...(d.offers||[])); }
  const times=docs.map(d=>new Date(d.updatedAt||0).getTime()).filter(Boolean); return listings.length?{listings:listings.slice(0,30),updatedAt:times.length?new Date(Math.max(...times)):null}:null;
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
  const rawPrice = p.offer_price ?? p.price_value ?? p.min_offer_price ?? p.price ?? p.selling_price ?? p.discounted_price; const price = typeof rawPrice==='string' ? Number(rawPrice.replace(/[^0-9.]/g,'')) : rawPrice;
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
  const rawQ = String(req.query.q || '').trim();
  const FIX = { samsng:'samsung', samsug:'samsung', mobil:'mobile', moble:'mobile', phne:'phone', shose:'shoes', nikee:'nike', delll:'dell', lipstik:'lipstick', earbud:'earbuds', kurti:'kurti', iphne:'iphone', aple:'apple', flipkrt:'flipkart', amazn:'amazon' };
  const q = rawQ.toLowerCase().split(/\s+/).map(w=>FIX[w]||w).join(' ');
  if (!q) return res.status(400).json({ error: 'Type a product name first.' });
  const key = process.env.APISH_KEY; const qcKey = process.env.QUICKCOMMERCE_API_KEY;
  if (!key && !qcKey) return res.status(503).json({ error: 'Live search is not connected yet.' });
  const force = req.query.force === '1'; const category = req.query.category === '1';
  const hit = await getCache(q.toLowerCase());
  if (hit && Date.now() - hit.at < 24 * 60 * 60 * 1000) return res.json({ ...hit.data, cached: true });
  if (!force) {
    const cat = await searchCatalogue(q);
    if ((!cat || cat.listings.length < 8) && mongoose.connection.readyState===1) MissingQuery.updateOne({query:q.toLowerCase()},{$inc:{count:1}},{upsert:true}).catch(()=>{});
    const catAge = cat?.updatedAt ? Date.now() - new Date(cat.updatedAt).getTime() : Infinity;
    if (cat && cat.listings.length >= 4 && catAge < 3 * 24 * 60 * 60 * 1000) return res.json({ query:q, listings:cat.listings, platformsChecked:[...new Set(cat.listings.map(l=>l.retailer))], checkedAt:cat.updatedAt, cached:true, catalogue:true });
    if (cat) req._staleCatalogue = cat; // sparse/old catalogue: refresh live below, fall back if live fails
    if (hit && (hit.data.listings||[]).length >= 8 && Date.now() - hit.at < 3 * 24 * 60 * 60 * 1000) return res.json({ ...hit.data, cached:true, stale:true });
  }
  try {
    const results = await Promise.allSettled(PLATFORMS.map(async platform => {
      if (key) {
        const extra = platform === 'Amazon' ? '&domain=amazon.in' : '';
        const r = await fetch(`https://api.api.sh/${APISH[platform]}/v1/search?q=${encodeURIComponent(q)}${extra}`, { headers: { 'x-api-key': key }, signal: AbortSignal.timeout(7000) });
        if (r.ok) { const data = await r.json(); const products = data?.products || data?.data?.products || data?.results || data?.data || []; const mapped = (Array.isArray(products) ? products : []).map((p, i) => mapProduct(p, platform, i)).filter(Boolean); if (mapped.length) return mapped.slice(0,8); }
      }
      if (!qcKey) throw new Error(platform);
      const url = `https://api.quickcommerceapi.com/v1/search?q=${encodeURIComponent(q)}&platform=${platform}&lat=${LAT}&lon=${LON}`;
      const r = await fetch(url, { headers: { 'X-API-Key': qcKey }, signal: AbortSignal.timeout(7000) });
      if (!r.ok) throw new Error(platform);
      const data = await r.json();
      const products = data?.data?.products || data?.products || data?.data || [];
      return (Array.isArray(products) ? products : []).map((p, i) => mapProduct(p, platform, i)).filter(Boolean).slice(0,8);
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
    const SYN = { mobile:['mobile','phone','smartphone','galaxy'], mobiles:['mobile','phone','smartphone','galaxy'], phone:['phone','mobile','smartphone','galaxy'], shoes:['shoe','shoes','sneaker'], shoe:['shoe','shoes','sneaker'], bag:['bag','backpack'], laptop:['laptop','notebook'] };
    const lev1 = (a,b) => { if (Math.abs(a.length-b.length)>1) return false; let d=0,i=0,j=0; while(i<a.length&&j<b.length){ if(a[i]===b[j]){i++;j++;} else { d++; if(d>1) return false; if(a.length>b.length)i++; else if(b.length>a.length)j++; else {i++;j++;} } } return d+Math.abs(a.length-b.length)<=1; };
    const matchWord = (title,w) => { const clean=title.replace(/\d+\.\d+/g,' '); if(/^\d+$/.test(w)) return clean.split(/[^a-z0-9]+/).includes(w); return (SYN[w]||[w]).some(s=>clean.includes(s)) || clean.split(/[^a-z0-9]+/).some(tw=>tw.startsWith(w)||w.startsWith(tw)&&tw.length>=3||(w.length>=5&&lev1(tw,w))); };
    // Exact related items only: brand + product must match (synonyms ok).
    const CAT = {
      'watch': ['watch'],
      'smartphone': ['smartphone','mobile','phone','galaxy','iphone','redmi','realme','vivo','oppo','oneplus','samsung','pixel','poco','iqoo','motorola','nokia'],
      'laptop': ['laptop','notebook','macbook'],
      'wireless earbuds': ['earbuds','headphone','headset','speaker','soundbar','neckband','audio'],
      'smart tv': ['tv','television'],
      'home appliances': ['washing machine','refrigerator','fridge','air conditioner','microwave','geyser','water purifier','vacuum','cooler','chimney','dishwasher','oven','heater','ceiling fan','table fan','iron','air purifier'],
      'kitchen appliances': ['air fryer','mixer','grinder','cookware','frying pan','kadai','pressure cooker','kettle','toaster','chimney','gas stove','induction','oven','juicer','sandwich maker'],
      'fashion dress': ['kurti','dress','shirt','t-shirt','tshirt','jeans','saree','top','jacket','hoodie','ethnic','gown','lehenga','trouser','shorts'],
      'shoes': ['shoe','shoes','sneaker','sandal','slipper','heel','loafer'],
      'beauty makeup': ['lipstick','foundation','mascara','eyeliner','serum','sunscreen','moisturizer','shampoo','makeup','kajal','compact','face wash','hair oil','perfume','nail polish'],
      'home decor bedsheet': ['bedsheet','curtain','pillow','lamp','decor','sofa cover','towel','blanket','cushion','doormat','wall clock','bed cover'],
    };
    const catWords = category ? (CAT[q] || []) : null;
    let all = results.flatMap(r => r.status === 'fulfilled' ? r.value : [])
      .filter(l => category ? (!catWords.length || catWords.some(w => l.title.toLowerCase().includes(w))) : words.every(w => matchWord(l.title.toLowerCase(), w)))
      .filter(l => wantsAccessory || !accessoryWords.some(w => l.title.toLowerCase().includes(w)));
    if (!all.length) all = results.flatMap(r => r.status === 'fulfilled' ? r.value : []).filter(l => words.some(w => l.title.toLowerCase().includes(w)));
    all.sort((a, b) => score(b) - score(a) || a.price - b.price);
    // Best exact result from each platform first, cheapest among those first; then rest by relevance.
    const seen = new Set(); const firsts = []; const rest = [];
    for (const l of all) { if (!seen.has(l.retailer)) { seen.add(l.retailer); firsts.push(l); } else rest.push(l); }
    const listings = [...firsts.sort((a, b) => a.price - b.price), ...rest].slice(0, 30);
    const platformsChecked = PLATFORMS.filter((_, i) => results[i].status === 'fulfilled');
    if (!listings.length) {
      if (req._staleCatalogue) return res.json({ query:q, listings:req._staleCatalogue.listings, checkedAt:req._staleCatalogue.updatedAt, cached:true, catalogue:true, stale:true });
      if (hit) return res.json({ ...hit.data, cached: true, stale: true });
      return res.status(502).json({ error: 'Live search credits are over for now. Popular searches still work; try again later.' });
    }
    const out = { query: q, listings, platformsChecked, checkedAt: new Date().toISOString(), cached: false };
    if (mongoose.connection.readyState === 1) SearchLog.create({ query: q.toLowerCase() }).catch(() => {});
    await setCache(q.toLowerCase(), out); await saveCatalogue(listings);
    checkPriceAlerts(listings).catch(() => {}); // email alerts, never blocks the search
    res.json(out);
  } catch {
    if (req._staleCatalogue) return res.json({ query:q, listings:req._staleCatalogue.listings, checkedAt:req._staleCatalogue.updatedAt, cached:true, catalogue:true, stale:true });
    res.status(502).json({ error: 'Live price service could not answer right now. Try again in a minute.' });
  }
});
router.get('/history', async (req,res)=>{
  const q=String(req.query.q||'').toLowerCase();
  if(mongoose.connection.readyState!==1) return res.json({history:[]});
  const words=q.replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>1 && !['apple','the','with'].includes(w));
  const docs=await Catalogue.find({title:new RegExp(words[0]||'','i')}).limit(50).lean().catch(()=>[]);
  const match=docs.filter(d=>words.every(w=>d.title.toLowerCase().includes(w)));
  const history=match.flatMap(d=>d.history||[]).sort((a,b)=>new Date(a.at)-new Date(b.at)).slice(-30)
    .map(h=>({price:h.price,retailer:h.retailer,date:new Date(h.at).toLocaleDateString('en-IN')}));
  res.json({history});
});
router.get('/popular', async (req,res)=>{
  if(mongoose.connection.readyState!==1) return res.json({products:[]});
  const docs=await Catalogue.find({}).sort({updatedAt:-1}).limit(60).lean().catch(()=>[]);
  const seen=new Set(); const products=[];
  for(const d of docs){
    const offers=(d.offers||[]).filter(o=>o.price).sort((a,b)=>a.price-b.price);
    if(!offers.length) continue;
    const k=d.title.toLowerCase().slice(0,40); if(seen.has(k)) continue; seen.add(k);
    products.push({title:d.title,image:d.image||offers[0].image,min:offers[0].price,retailer:offers[0].retailer,rating:offers[0].rating,offers:offers.slice(0,5),updatedAt:d.updatedAt});
    if(products.length>=12) break;
  }
  res.json({products});
});
router.get('/suggest', async (req,res)=>{
  const q=String(req.query.q||'').trim().toLowerCase();
  if(q.length<2 || mongoose.connection.readyState!==1) return res.json({suggestions:[]});
  const rx=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
  const [docs,logs]=await Promise.all([
    Catalogue.find({title:rx}).limit(20).lean().catch(()=>[]),
    SearchLog.find({query:rx}).sort({createdAt:-1}).limit(20).lean().catch(()=>[])
  ]);
  const out=[]; const seen=new Set();
  for(const s of [...logs.map(l=>l.query),...docs.map(d=>d.title)]){
    const k=s.toLowerCase(); if(seen.has(k)) continue; seen.add(k); out.push(s);
    if(out.length>=8) break;
  }
  res.json({suggestions:out});
});
export default router;