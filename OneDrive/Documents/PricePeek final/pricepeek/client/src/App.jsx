import { useEffect, useMemo, useState } from 'react';

const popular = ['Nike shoes', 'iPhone 15', 'Swiss Beauty lipstick', 'kurti', 'wireless earbuds', 'sunscreen'];
const homeCategories = [
  { icon: '⌚', label: 'Watches', q: 'watch' },
  { icon: '📱', label: 'Mobiles', q: 'smartphone' },
  { icon: '💻', label: 'Laptops', q: 'laptop' },
  { icon: '🎧', label: 'Audio', q: 'wireless earbuds' },
  { icon: '📺', label: 'TVs', q: 'smart tv' },
  { icon: '🧺', label: 'Appliances', q: 'home appliances' },
  { icon: '🍳', label: 'Kitchen', q: 'kitchen appliances' },
  { icon: '👕', label: 'Fashion', q: 'fashion dress' },
  { icon: '👟', label: 'Footwear', q: 'shoes' },
  { icon: '💄', label: 'Beauty', q: 'beauty makeup' },
  { icon: '🏠', label: 'Home', q: 'home decor bedsheet' },
];
const CategoryIcon = ({label}) => { const paths={Watches:<><path d="M9 3h6M9 21h6"/><circle cx="12" cy="12" r="5"/><path d="M12 9v3l2 1"/></>,Mobiles:<><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></>,Laptops:<><rect x="5" y="5" width="14" height="10" rx="1"/><path d="M3 19h18"/></>,Audio:<><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1"/><rect x="17" y="14" width="4" height="6" rx="1"/></>,TVs:<><rect x="3" y="6" width="18" height="12" rx="1"/><path d="M9 21h6"/></>,Appliances:<><rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="13" r="4"/><path d="M9 6h.01M12 6h.01"/></>,Kitchen:<><circle cx="10" cy="13" r="6"/><path d="M15 10l6-5"/></>,Fashion:<><path d="M8 4L3 8l3 3v9h12v-9l3-3-5-4a4 4 0 0 1-8 0z"/></>,Footwear:<><path d="M3 16c4 0 7-1 9-4l2 2c2 1 4 1 7 1v3H3z"/></>,Beauty:<><path d="M10 3h4v6h-4zM8 9h8v12H8z"/></>,Home:<><path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/></>}; return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[label]}</svg>; };
const inr = (n) => '₹' + n.toLocaleString('en-IN');

function PriceChart({ history }) {
  const prices = history.map(h => h.price);
  const min = Math.min(...prices), max = Math.max(...prices);
  const points = history.map((h, i) => `${history.length===1?50:(i / (history.length - 1)) * 100},${90 - ((h.price - min) / Math.max(1, max - min)) * 70}`).join(' ');
  return (
    <div>
      <svg viewBox="0 0 100 100" className="chart" preserveAspectRatio="none" aria-label="Price history chart">
        <polyline points={points} fill="none" stroke="#ea580c" strokeWidth="2.5" />
      </svg>
      <div className="chart-labels"><span>{history[0].date}</span><span>Low {inr(min)}</span><span>{history[history.length - 1].date}</span></div>
    </div>
  );
}


const ACCESSORY = ['case','cover','charger','cable','protector','tempered','glass','strap','stand','holder','skin','pouch','adapter','earbuds case','back cover','screen guard','guard','sleeve','mount','dock','cleaner','wipe'];
function groupListings(listings, query) {
  const q = (query || '').toLowerCase();
  const wantsAccessory = ACCESSORY.some(w => q.includes(w));
  const clean = listings.filter(l => wantsAccessory || !ACCESSORY.some(w => l.title.toLowerCase().includes(w)));
  // Words that describe a listing, not which product it is. Removing these
  // lets "Nike Men's Run Defy Running Shoes" and "Nike Run Defy Shoes For
  // Men (Black, 8)" land in the same group, not only iPhone titles.
  const ignore = new Set(['with','for','and','the','new','buy','online','india','best','price','apple','display','promotion','chip','camera','system','battery','life','silver','black','orange','cosmic','blue','green','white','grey','gray','gold','pink','purple','red','moonlight','midnight','starlight','men','mens','women','womens','unisex','running','shoes','shoe','sneakers','footwear','headphones','headset','earbuds','wireless','bluetooth','noise','cancelling','canceling','storage','ram','rom','inch','inches','cm','gb','tb','ml','kg','g','pack','combo','set','original','genuine','latest','edition','series','model','smartphone','mobile','phone','laptop','watch','lipstick','shade']);
  const special = ['pro','max','plus','ultra','lite','mini','air','neo','prime','fe','se','xl','xxl'];
  const info = (title) => {
    const raw = title.toLowerCase();
    // Variant that changes the price: keep these apart (128GB vs 256GB etc).
    const storage = (raw.match(/(\d+)\s*(gb|tb)\b(?!\s*ram)/) || []).slice(1).join('');
    const ram = (raw.match(/(\d+)\s*gb\s*ram/) || [])[1] || '';
    const shade = (raw.match(/shade\s*[-#:]?\s*([a-z0-9]+)/) || [])[1] || '';
    const volume = (raw.match(/(\d+(?:\.\d+)?)\s*(ml|kg)\b/) || []).slice(1).join('');
    const variant = [storage, ram && ram + 'ram', shade && 'shade' + shade, volume].filter(Boolean).join('|');
    let tokens = raw.replace(/(\d)\.(\d)/g, '$1$2').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
      .filter(w => w.length > 1 && !ignore.has(w));
    // "WH-1000XM5" -> wh + 1000xm5, "WH1000XM5" stays one token: join them.
    const merged = [];
    for (let i = 0; i < tokens.length; i++) {
      if (/^[a-z]{1,3}$/.test(tokens[i]) && /^[0-9]+[a-z]/.test(tokens[i + 1] || '')) merged.push(tokens[i] + tokens[++i]);
      else merged.push(tokens[i]);
    }
    const variantNums = new Set([storage.replace(/\D/g, ''), ram, shade, volume.replace(/\D/g, '')].filter(Boolean));
    tokens = [...new Set(merged)].filter(w => !(/^\d+$/.test(w) && variantNums.has(w)))
      .filter(w => !(/shoe|sneaker|footwear/.test(raw) && /^\d+$/.test(w) && +w <= 13)).slice(0, 8);
    return {
      tokens: new Set(tokens),
      models: new Set(tokens.filter(w => /[a-z]/.test(w) && /\d/.test(w))),
      numbers: new Set(tokens.filter(w => /^\d+$/.test(w))),
      special: special.filter(w => tokens.includes(w)).join(' '),
      variant,
    };
  };
  const sameProduct = (a, b) => {
    if (a.special !== b.special) return false; // Pro vs Pro Max stay apart
    if (a.variant && b.variant && a.variant !== b.variant) return false;
    // Different model numbers (M17 vs A17, iPhone 17 vs 16) stay apart.
    const subset = (x, y) => [...x].every(w => y.has(w));
    if (a.models.size && b.models.size && !subset(a.models, b.models) && !subset(b.models, a.models)) return false;
    if (a.numbers.size && b.numbers.size && ![...a.numbers].some(w => b.numbers.has(w))) return false;
    const shared = [...a.tokens].filter(w => b.tokens.has(w)).length;
    const smaller = Math.min(a.tokens.size, b.tokens.size);
    return shared >= 2 && shared / Math.max(1, smaller) >= 0.6;
  };
  const groups = [];
  for (const l of clean) {
    const mine = info(l.title);
    let g = groups.find(x => sameProduct(x.info, mine));
    if (!g) {
      g = { key: [...mine.tokens].join(' ') + mine.variant, title: l.title, image: l.image, offers: [], info: mine };
      groups.push(g);
    }
    if (l.title.length < g.title.length) g.title = l.title;
    if (!g.image && l.image) g.image = l.image;
    const ex = g.offers.find(o => o.retailer === l.retailer);
    if (!ex) g.offers.push(l); else if (l.price < ex.price) Object.assign(ex, l);
  }
  return groups.map(g => ({ key: g.key, title: g.title, image: g.image, offers: g.offers.sort((a, b) => a.price - b.price), min: Math.min(...g.offers.map(o => o.price)) }));
}

const affiliateUrl = (url, retailer) => {
  try {
    const u = new URL(url);
    if (/amazon\./i.test(u.hostname) || retailer === 'Amazon') u.searchParams.set('tag', 'pricepeekin-21');
    return u.toString();
  } catch { return url; }
};
export default function App() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('deal');
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState(null); const [product, setProduct] = useState(null); const [history, setHistory] = useState([]); const [alertMsg, setAlertMsg] = useState(''); const [popularProducts, setPopularProducts] = useState([]); const [suggestions, setSuggestions] = useState([]);
  const [wishlist, setWishlist] = useState(() => JSON.parse(localStorage.getItem('pricepeek-wishlist') || '[]'));
  const [alerts, setAlerts] = useState(() => JSON.parse(localStorage.getItem('pricepeek-alerts') || '{}'));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState('home');
  const [live, setLive] = useState(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('pricepeek-user') || 'null'));
  const [token, setToken] = useState(() => localStorage.getItem('pricepeek-token') || '');
  const [savedItems, setSavedItems] = useState(() => JSON.parse(localStorage.getItem('pricepeek-saved-items') || '{}'));
  const [stats, setStats] = useState(null);
  const [platformFilter, setPlatformFilter] = useState('All');
  const [liveSort, setLiveSort] = useState('best');
  const [budget, setBudget] = useState(0);

  useEffect(() => { localStorage.setItem('pricepeek-wishlist', JSON.stringify(wishlist)); }, [wishlist]);
  useEffect(() => { localStorage.setItem('pricepeek-alerts', JSON.stringify(alerts)); }, [alerts]);
  useEffect(() => { localStorage.setItem('pricepeek-saved-items', JSON.stringify(savedItems)); }, [savedItems]);
  useEffect(() => { fetch('/api/live-search/popular').then(r=>r.json()).then(d=>setPopularProducts(d.products||[])).catch(()=>{}); fetch('/api/analytics/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: location.pathname, referrer: document.referrer }) }).catch(() => {}); }, []);
  async function viewStats() {
    const key = prompt('Enter your analytics key');
    if (!key) return;
    const res = await fetch(`/api/analytics/stats?key=${encodeURIComponent(key)}`);
    const data = await res.json();
    if (!res.ok) { alert(data.error || 'Could not load stats'); return; }
    setStats(data);
  }

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ q: query, category, sort });
    fetch(`/api/products?${params}`)
      .then(r => { if (!r.ok) throw new Error('API error'); return r.json(); })
      .then(data => { setProducts(data.products); setError(''); })
      .catch(() => setError('Could not load products. Is the PricePeek server running on port 5000?'))
      .finally(() => setLoading(false));
  }, [query, category, sort]);

  useEffect(() => {
    if (!token) return;
    fetch('/api/auth/me/wishlist', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ wishlist, alerts }) }).catch(() => {});
  }, [wishlist, alerts, token]);

  function extractProductFromLink(text) {
    const t = String(text || '').trim();
    if (!/^https?:\/\//i.test(t)) return t;
    try {
      const u = new URL(t);
      const parts = u.pathname.split('/').filter(Boolean).map(p => decodeURIComponent(p).replace(/[-_]+/g, ' ').trim());
      const skip = /^(dp|gp|product|products|p|item|buy|shop|store|en|in|ref|sr|search|category|categories|collections?)$/i;
      const candidates = parts.filter(p => p.length > 3 && !skip.test(p) && !/^[A-Z0-9]{8,}$/.test(p) && !/^\d+$/.test(p));
      const best = candidates.sort((a,b) => b.length - a.length)[0] || '';
      const cleaned = best.replace(/\b(buy online|online|price in india|india|best price|lowest price)\b/gi, '').replace(/\s+/g, ' ').trim();
      return cleaned || t;
    } catch { return t; }
  }

  async function searchLive(term, force=false, category=false) {
    const raw = (typeof term === 'string' ? term : query).trim();
    const q = extractProductFromLink(raw);
    if (!q) { alert('Type a product name first.'); return; }
    setQuery(q);
    setLiveLoading(true); setLive(null); setBudget(0); setPlatformFilter('All');
    try {
      const res = await fetch(`/api/live-search?q=${encodeURIComponent(q)}${force?'&force=1':''}${category?'&category=1':''}`);
      const data = await res.json();
      if (!res.ok) { setLive({ error: data.error || 'Live search failed.' }); return; }
      setLive(data);
    } catch { setLive({ error: 'Live search failed. Is the server running?' }); }
    finally { setLiveLoading(false); }
  }

  async function handleAuth(event) {
    event.preventDefault();
    const res = await fetch(`/api/auth/${authMode === 'login' ? 'login' : 'register'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(authForm) });
    const data = await res.json();
    if (!res.ok) { alert(data.error || 'Something went wrong'); return; }
    setUser(data.user); setToken(data.token); setWishlist(data.wishlist || []); setAlerts(data.alerts || {});
    localStorage.setItem('pricepeek-user', JSON.stringify(data.user));
    localStorage.setItem('pricepeek-token', data.token);
    setAuthOpen(false);
    alert(`Welcome${authMode === 'login' ? ' back' : ''}, ${data.user.name}!`);
  }
  function logout() { setUser(null); setToken(''); localStorage.removeItem('pricepeek-user'); localStorage.removeItem('pricepeek-token'); }

  const wishlistProducts = useMemo(() => products.filter(p => wishlist.includes(p.id)), [products, wishlist]);
  const toggleWish = (id) => setWishlist(w => w.includes(id) ? w.filter(x => x !== id) : [...w, id]);
  useEffect(() => { const q = new URLSearchParams(location.search).get('q'); if (q) searchLive(q); }, []);
  const shareProduct = async (g) => { const best=[...g.offers].sort((x,y)=>x.price-y.price)[0]; const url=`https://pricepeekin.netlify.app/?q=${encodeURIComponent(g.title)}`; const text=`👀 ${g.title}\nCheapest: ${inr(g.min)}${best?` on ${best.retailer}`:''}\nCompare all stores on PricePeek: ${url}`; if(navigator.share){ try{await navigator.share({title:'PricePeek',text,url});}catch{} } else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`,'_blank'); };
  const toggleGroupWish = (g) => { const best = [...g.offers].sort((a,b)=>a.price-b.price)[0]; if (!best) return; setSavedItems(s => ({ ...s, [best.id]: best })); toggleWish(best.id); };

  return (
    <main className="page">
      <nav className="nav">
        <button className="logo-btn" onClick={() => setPage('home')}><span className="logo-mark">👀</span><span className="logo-text">Price<em>Peek</em><small>Compare before you buy</small></span></button>
        <div className="nav-actions">
          <button className="nav-btn" onClick={() => { setPage('wishlist'); window.scrollTo({ top: 0 }); }}>❤️ Wishlist ({wishlist.length})</button>
          <a className="nav-btn share-btn" href={`https://wa.me/?text=${encodeURIComponent('👀 PricePeek — compare live prices on Amazon, Flipkart, Myntra, Nykaa & Meesho in one search: https://pricepeekin.netlify.app')}`} target="_blank" rel="noreferrer">Share</a>
          {user ? <><span>Hi, {user.name}</span><button className="nav-btn" onClick={logout}>Logout</button></> : <button className="nav-btn primary-nav" onClick={() => setAuthOpen(true)}>Login / Sign up</button>}
        </div>
      </nav>

      {page === 'home' && (<section className="hero">
        <p className="eyebrow">India’s price comparison helper</p>
        <h1>Find the lowest price, without opening 10 apps.</h1>
        <p className="subtitle">Search any product and compare availability and total price, including delivery, across online shopping platforms.</p>
        <div className="search-wrap"><div className="search">
          <input value={query} onChange={e => { const v=e.target.value; setQuery(v); if(v.trim().length>=2){ fetch(`/api/live-search/suggest?q=${encodeURIComponent(v.trim())}`).then(r=>r.json()).then(d=>setSuggestions(d.suggestions||[])).catch(()=>setSuggestions([])); } else setSuggestions([]); }} onKeyDown={e => { if (e.key === 'Enter') searchLive(); }} placeholder="Search product or paste Amazon/Flipkart link…" aria-label="Search products" />
        {suggestions.length>0 && <div className="suggestions">{suggestions.map(s=><button key={s} onClick={()=>{setSuggestions([]);searchLive(s);}}>🔍 {s}</button>)}</div>}
        <button className="live-btn" onClick={() => searchLive()} disabled={liveLoading}>{liveLoading ? "Searching…" : "Search prices"}</button>
        </div></div>
        <div className="home-categories">
          {homeCategories.map(c => (
            <button key={c.label} className="home-category" onClick={() => searchLive(c.q, false, true)}>
              <span className="home-category-icon"><CategoryIcon label={c.label} /></span>
              <span>{c.label}</span>
            </button>
          ))}
        </div>
        <div className="categories">
          {popular.map(c => <button key={c} onClick={() => searchLive(c)}>{c}</button>)}
        </div>
        <div className="store-strip"><span>Comparing</span><strong>Amazon</strong><strong>Flipkart</strong><strong>Myntra</strong><strong>Nykaa</strong><strong>Meesho</strong></div>
        <div className="how-it-works"><div><b>1</b><strong>Search once</strong><p>Type any product name.</p></div><div><b>2</b><strong>Compare stores</strong><p>Same product grouped, cheapest highlighted.</p></div><div><b>3</b><strong>Buy smart</strong><p>Check rating, price history and alerts.</p></div></div>

      </section>)}
      {page === 'home' && !live && popularProducts.length>0 && (
        <section className="live-results"><h2>Popular on PricePeek</h2>
          <div className="results-row">{popularProducts.map(p=>(
            <div className="live-card group-card" key={p.title} style={{cursor:'pointer'}} onClick={()=>searchLive(p.title)}>
              {p.image && <img src={p.image} alt="" />}
              <div className="group-main"><div style={{display:'flex',justifyContent:'space-between',gap:8}}><strong>{p.title}</strong><button className="nav-btn" onClick={(e)=>{e.stopPropagation();shareProduct({title:p.title,min:p.min,offers:p.offers});}}>↗ Share</button></div>
              <p className="offer-row"><span>{p.retailer}</span><span>{inr(p.min)}{p.rating?` · ★ ${Number(p.rating).toFixed(1)}`:''}<span className="badge">Cheapest</span></span><span>Compare →</span></p></div>
            </div>
          ))}</div>
        </section>
      )}
      {page === 'home' && error && <p className="error">{error}</p>}
      {page === 'home' && live && (
        <section className="live-results">
          <h2>Prices{live.query ? ` for “${live.query}”` : ''}</h2>{live.catalogue && <p className="note">From PricePeek catalogue · last checked {live.checkedAt ? new Date(live.checkedAt).toLocaleString('en-IN') : ''} <button className="nav-btn" onClick={() => searchLive(live.query, true)}>Check live price</button></p>}
          {live.error && <p className="error">{live.error}</p>}
          {live.listings && live.listings.length > 0 && (
            <div className="live-controls">
              {['All', 'Amazon', 'Flipkart', 'Myntra', 'Nykaa', 'Meesho'].map(pl => (
                <button key={pl} className={platformFilter === pl ? 'active' : ''} onClick={() => setPlatformFilter(pl)}>{pl}</button>
              ))}
              <select value={liveSort} onChange={e => setLiveSort(e.target.value)} aria-label="Sort live results">
                <option value="best">Best match</option>
                <option value="lowest">Price: low to high</option>
                <option value="highest">Price: high to low</option>
              </select>
            </div>
          )}
          {live.listings && live.listings.length > 0 && (
            <div className="live-controls" aria-label="Budget filter">
              <span style={{fontWeight:700}}>Budget:</span>
              {[{label:'All prices',value:0},{label:'Under ₹500',value:500},{label:'Under ₹1,000',value:1000},{label:'Under ₹5,000',value:5000},{label:'Under ₹10,000',value:10000},{label:'Under ₹50,000',value:50000}].map(b => (
                <button key={b.label} className={budget === b.value ? 'active' : ''} onClick={() => setBudget(b.value)}>{b.label}</button>
              ))}
            </div>
          )}
          {live.listings && live.listings.length === 0 && <p>No live listings found. Try a clearer product name.</p>}
          {live.listings && live.listings.length > 0 && groupListings(live.listings, live.query).filter(g => (platformFilter === 'All' || g.offers.some(o => o.retailer === platformFilter)) && (!budget || g.min <= budget)).length === 0 && <p className="note">No products in this budget / store filter. Try a higher budget or All prices.</p>}
          <div className="results-row">{live.listings && groupListings(live.listings, live.query)
            .filter(g => (platformFilter === 'All' || g.offers.some(o => o.retailer === platformFilter)) && (!budget || g.min <= budget))
            .sort((a, b) => liveSort === 'lowest' ? a.min - b.min : liveSort === 'highest' ? b.min - a.min : b.offers.length - a.offers.length || a.min - b.min)
            .map(g => (
            <div className="live-card group-card" key={g.key}>
              {g.image && <img src={g.image} alt="" />}
              <div className="group-main"><div style={{display:'flex',justifyContent:'space-between',gap:8}}><strong style={{cursor:'pointer'}} onClick={async()=>{setProduct(g);setPage('product');window.scrollTo({top:0});try{const r=await fetch(`/api/live-search/history?q=${encodeURIComponent(g.title)}`);const d=await r.json();setHistory(d.history||[]);}catch{setHistory([]);}}}>{g.title}</strong><span style={{display:'flex',gap:6}}><button className="nav-btn" aria-label="Share product" onClick={() => shareProduct(g)}>↗ Share</button><button className="nav-btn" aria-label="Add to wishlist" onClick={() => toggleGroupWish(g)}>{g.offers.some(o=>wishlist.includes(o.id)) ? '❤️' : '🤍'}</button></span></div>
                <div className="offer-grid">{g.offers.filter(o => platformFilter === 'All' || o.retailer === platformFilter).map(o => (
                  <p key={o.id} className="offer-row"><span>{o.retailer}</span><span>{inr(o.price)}{o.mrp && o.mrp > o.price ? ` · MRP ${inr(o.mrp)}` : ''}{o.rating ? ` · ★ ${Number(o.rating).toFixed(1)}` : ''}{o.price === g.min && <span className="badge">Cheapest</span>}</span><a href={affiliateUrl(o.url, o.retailer)} target="_blank" rel="noreferrer">View deal →</a></p>
                ))}</div>
              </div>
            </div>
          ))}</div>
          {live.checkedAt && <p className="trust-note">Last updated {new Date(live.checkedAt).toLocaleString('en-IN')}{live.cached ? ' · from PricePeek catalogue' : ''} · Delivery charges may apply and are confirmed on the store page · Prices can change before buying.</p>}
        </section>
      )}
      {page === 'product' && product && (
        <section className="wishlist"><button className="nav-btn" onClick={()=>setPage('home')}>← Back to results</button>
          <div className="live-card group-card">{product.image && <img src={product.image} alt="" />}
          <div className="group-main"><div style={{display:'flex',justifyContent:'space-between',gap:8}}><strong>{product.title}</strong><span style={{display:'flex',gap:6}}><button className="nav-btn" onClick={()=>shareProduct(product)}>↗ Share</button><button className="nav-btn" onClick={()=>toggleGroupWish(product)}>{product.offers.some(o=>wishlist.includes(o.id))?'❤️':'🤍'}</button></span></div>
          <p>Lowest {inr(product.min)} · {product.offers.length} stores</p>
          {[...product.offers].sort((a,b)=>a.price-b.price).map(o=>(
            <p key={o.id} className="offer-row"><span>{o.retailer}</span><span>{inr(o.price)}{o.mrp&&o.mrp>o.price?` · MRP ${inr(o.mrp)}`:''}{o.rating?` · ★ ${Number(o.rating).toFixed(1)}`:''}{o.price===product.min&&<span className="badge">Cheapest</span>}</span><a href={affiliateUrl(o.url,o.retailer)} target="_blank" rel="noreferrer">View deal →</a></p>
          ))}
                    <h3>Price history</h3>
          {history.length>1 ? <PriceChart history={history} /> : <div><PriceChart history={product.offers.map(o=>({price:o.price,date:o.retailer}))} /><p className="note">Today’s store prices. Daily history graph builds as prices are checked again.</p></div>}
          {history.length>0 && <p className="note">Lowest {inr(Math.min(...history.map(h=>h.price)))} · Average {inr(Math.round(history.reduce((s,h)=>s+h.price,0)/history.length))} · Highest {inr(Math.max(...history.map(h=>h.price)))}</p>}
          <div className="alert-row"><label>Alert me below ₹<input type="number" min="1" placeholder={product.min} defaultValue={product.min} id="alert-price" /></label>
          <button className="primary" onClick={()=>{const v=Number(document.getElementById('alert-price').value);const best=[...product.offers].sort((a,b)=>a.price-b.price)[0];if(v>0&&best){setAlerts(x=>({...x,[best.id]:{target:v,title:best.title,retailer:best.retailer,url:best.url}}));setSavedItems(s=>({...s,[best.id]:best}));if(!wishlist.includes(best.id))toggleWish(best.id);setAlertMsg(user?`✅ Alert set below ${inr(v)}. We will email ${user.email} when the price drops.`:`✅ Alert set below ${inr(v)}. Login so we can email you when the price drops.`);}}}>Set alert</button>{alertMsg && <p className="note">{alertMsg}</p>}</div>
          </div></div>
        </section>
      )}
      {page === 'wishlist' && (
        <section className="wishlist" id="wishlist-section">
          <div className="wishlist-head"><h2>❤️ Your wishlist</h2><button className="nav-btn" onClick={() => setPage('home')}>← Back to shopping</button></div>{wishlist.length === 0 && <p>Your wishlist is empty. Search a product and tap the heart to save it here.</p>}
          {wishlist.map(id => savedItems[id]).filter(Boolean).map(l => (<div className="wishlist-item" key={l.id}>{l.image && <img src={l.image} alt="" />}<div><strong>{l.title}</strong><br />{l.retailer} · {inr(l.price)}{alerts[l.id] && <><br />🔔 Alert below {inr(typeof alerts[l.id] === 'object' ? alerts[l.id].target : alerts[l.id])}{user ? ` · email to ${user.email}` : ' · login for email alert'}</>}</div><a href={affiliateUrl(l.url, l.retailer)} target="_blank" rel="noreferrer">View deal →</a><button className="nav-btn" onClick={() => toggleWish(l.id)}>Remove</button></div>))}
        </section>
      )}

      {selected && (
        <div className="overlay" onClick={() => setSelected(null)}>
          <section className="modal" onClick={e => e.stopPropagation()}>
            <button className="close" onClick={() => setSelected(null)}>×</button>
            <p className="brand">{selected.brand} · {selected.category}</p>
            <h2>{selected.imageEmoji} {selected.name}</h2>
            <p className="hint">{selected.buyHint} · Deal score {selected.dealScore}/100</p>
            <h3>Price comparison</h3>
            <div className="offers">
              {selected.offers.map((o, i) => (
                <div className={`offer ${i === 0 && o.inStock ? 'winner' : ''}`} key={o.platform + i}>
                  <div><strong>{o.platform}</strong>{i === 0 && o.inStock && <span className="badge">Lowest total</span>}<br />
                    <small>{o.inStock ? `In stock · delivery in ${o.deliveryDays} days · ★ ${o.rating}` : 'Out of stock'} · checked {new Date(o.lastChecked).toLocaleString('en-IN')}</small></div>
                  <div className="offer-price">{inr(o.price)}<br /><small>+ {o.delivery ? inr(o.delivery) + ' delivery' : 'Free delivery'} = <strong>{inr(o.totalPrice)}</strong></small></div>
                </div>
              ))}
            </div>
            <h3>Price history</h3>
            <PriceChart history={selected.priceHistory} />
            <div className="alert-row">
              <label>Alert me below ₹
                <input type="number" min="1" placeholder={selected.lowestTotalPrice} id="alert-price" />
              </label>
              <button className="primary" onClick={() => {
                const v = Number(document.getElementById('alert-price').value);
                if (v > 0) { setAlerts(a => ({ ...a, [selected.id]: v })); if (!wishlist.includes(selected.id)) toggleWish(selected.id); alert(`Price alert set below ${inr(v)} for ${selected.name}`); }
              }}>Set alert</button>
            </div>
          </section>
        </div>
      )}
      {authOpen && (
        <div className="overlay" onClick={() => setAuthOpen(false)}>
          <section className="modal auth-modal" onClick={e => e.stopPropagation()}>
            <button className="close" onClick={() => setAuthOpen(false)}>×</button>
            <h2>{authMode === 'login' ? 'Welcome back' : 'Create your PricePeek account'}</h2>
            <p className="hint">Save your wishlist and price alerts to your account.</p>
            <form className="auth-form" onSubmit={handleAuth}>
              {authMode === 'register' && <label>Name<input value={authForm.name} onChange={e => setAuthForm({ ...authForm, name: e.target.value })} required placeholder="Your full name" /></label>}
              <label>Email<input type="email" value={authForm.email} onChange={e => setAuthForm({ ...authForm, email: e.target.value })} required placeholder="you@example.com" /></label>
              <label>Password<input type="password" value={authForm.password} onChange={e => setAuthForm({ ...authForm, password: e.target.value })} required minLength="6" placeholder="At least 6 characters" /></label>
              <button className="primary" type="submit">{authMode === 'login' ? 'Login' : 'Sign up'}</button>
            </form>
            <p className="auth-switch">{authMode === 'login' ? 'New to PricePeek?' : 'Already have an account?'} <button onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>{authMode === 'login' ? 'Create account' : 'Login'}</button></p>
          </section>
        </div>
      )}
      <section className="about"><h2>About PricePeek</h2><p>PricePeek helps shoppers in India compare live prices for the same product across Amazon, Flipkart, Myntra, Nykaa and Meesho in one search, so you can find the lowest price without opening ten apps. Search any product, see prices grouped by store, save items to your wishlist, and tap View deal to buy from the store you choose. Prices and availability change often, so always confirm on the store page before buying.</p></section>
      <footer>© 2026 PricePeek · Contact: <a href="mailto:pricepeekin@gmail.com">pricepeekin@gmail.com</a> · Prices from Amazon, Flipkart, Myntra, Nykaa and Meesho · Prices can change, confirm before buying · As an Amazon Associate I earn from qualifying purchases. We may earn a commission when you buy through links on this site, at no extra cost to you. · <button className="link-btn" onClick={viewStats}>Stats</button></footer>
      {stats && (
        <div className="overlay" onClick={() => setStats(null)}>
          <section className="modal stats-modal" onClick={e => e.stopPropagation()}>
            <button className="close" onClick={() => setStats(null)}>×</button>
            <p className="eyebrow">PricePeek analytics</p>
            <h2 className="stats-title">Visitor dashboard</h2>
            <div className="stats-grid">
              <div className="stat-card"><span>Total visits</span><strong>{stats.totalVisits}</strong></div>
              <div className="stat-card"><span>Today</span><strong>{stats.visitsToday}</strong></div>
              <div className="stat-card"><span>Last 7 days</span><strong>{stats.visitsWeek}</strong></div>
              <div className="stat-card"><span>Unique visitors</span><strong>{stats.uniqueVisitors}</strong></div>
            </div>
            <div className="stats-cols">
              <div>
                <h3>Top searches</h3>
                {stats.topSearches.length === 0 && <p className="muted">No searches yet.</p>}
                {stats.topSearches.map(t => (
                  <div className="bar-row" key={t.query}>
                    <span>{t.query}</span>
                    <div className="bar"><i style={{ width: `${Math.max(8, (t.count / stats.topSearches[0].count) * 100)}%` }} /></div>
                    <b>{t.count}</b>
                  </div>
                ))}
              </div>
              <div>
                <h3>Devices</h3>
                {stats.devices.map(d => <p className="device-row" key={d._id}><span>{d._id === 'mobile' ? '📱 Mobile' : '💻 Desktop'}</span><b>{d.count}</b></p>)}
                <h3>Recent searches</h3>
                {stats.recentSearches.length === 0 && <p className="muted">Nothing yet.</p>}
                {stats.recentSearches.slice(0, 6).map((r, i) => <p className="recent-row" key={i}><span>{r.query}</span><small>{new Date(r.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small></p>)}
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}