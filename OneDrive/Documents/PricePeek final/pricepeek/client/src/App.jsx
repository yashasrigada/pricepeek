import { useEffect, useMemo, useState } from 'react';

const popular = ['Nike shoes', 'iPhone 15', 'Swiss Beauty lipstick', 'kurti', 'wireless earbuds', 'sunscreen'];
const inr = (n) => '₹' + n.toLocaleString('en-IN');

function PriceChart({ history }) {
  const prices = history.map(h => h.price);
  const min = Math.min(...prices), max = Math.max(...prices);
  const points = history.map((h, i) => `${(i / (history.length - 1)) * 100},${90 - ((h.price - min) / Math.max(1, max - min)) * 70}`).join(' ');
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
  const groups = new Map();
  for (const l of clean) {
    const t = l.title.toLowerCase().replace(/[^a-z0-9 ]/g, ' ');
    const tokens = t.split(/\s+/).filter(w => w.length > 1 && !['with','for','and','the','new','buy','online','india','best','price'].includes(w));
    const nums = tokens.filter(w => /\d/.test(w));
    const key = [...tokens.slice(0, 4), ...nums.slice(0, 3)].join(' ');
    if (!groups.has(key)) groups.set(key, { key, title: l.title, image: l.image, offers: [] });
    const g = groups.get(key);
    if (l.title.length < g.title.length) g.title = l.title;
    if (!g.image && l.image) g.image = l.image;
    const ex = g.offers.find(o => o.retailer === l.retailer);
    if (!ex) g.offers.push(l); else if (l.price < ex.price) Object.assign(ex, l);
  }
  return [...groups.values()].map(g => ({ ...g, offers: g.offers.sort((a,b)=>a.price-b.price), min: Math.min(...g.offers.map(o=>o.price)) }));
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
  const [selected, setSelected] = useState(null);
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

  useEffect(() => { localStorage.setItem('pricepeek-wishlist', JSON.stringify(wishlist)); }, [wishlist]);
  useEffect(() => { localStorage.setItem('pricepeek-alerts', JSON.stringify(alerts)); }, [alerts]);
  useEffect(() => { localStorage.setItem('pricepeek-saved-items', JSON.stringify(savedItems)); }, [savedItems]);
  useEffect(() => { fetch('/api/analytics/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: location.pathname, referrer: document.referrer }) }).catch(() => {}); }, []);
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

  async function searchLive(term) {
    const q = (typeof term === 'string' ? term : query).trim();
    if (!q) { alert('Type a product name first.'); return; }
    setQuery(q);
    setLiveLoading(true); setLive(null);
    try {
      const res = await fetch(`/api/live-search?q=${encodeURIComponent(q)}`);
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

  return (
    <main className="page">
      <nav className="nav">
        <button className="logo-btn" onClick={() => setPage('home')}>👀 PricePeek</button>
        <div className="nav-actions">
          <button className="nav-btn" onClick={() => { setPage('wishlist'); window.scrollTo({ top: 0 }); }}>❤️ Wishlist ({wishlist.length})</button>
          <a className="nav-btn share-btn" href={`https://wa.me/?text=${encodeURIComponent('👀 PricePeek — compare live prices on Amazon, Flipkart, Myntra, Nykaa & Meesho in one search: https://pricepeek-t74u.onrender.com')}`} target="_blank" rel="noreferrer">Share</a>
          {user ? <><span>Hi, {user.name}</span><button className="nav-btn" onClick={logout}>Logout</button></> : <button className="nav-btn primary-nav" onClick={() => setAuthOpen(true)}>Login / Sign up</button>}
        </div>
      </nav>

      {page === 'home' && (<section className="hero">
        <p className="eyebrow">India’s price comparison helper</p>
        <h1>Find the lowest price, without opening 10 apps.</h1>
        <p className="subtitle">Search any product and compare availability and total price, including delivery, across online shopping platforms.</p>
        <div className="search">
          <input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') searchLive(); }} placeholder="Search any product: lipstick, shoes, phone…" aria-label="Search products" />
        </div>
        <button className="live-btn" onClick={() => searchLive()} disabled={liveLoading}>{liveLoading ? "Searching Amazon, Flipkart, Myntra, Nykaa, Meesho…" : "🔴 Search live prices on all 5 platforms"}</button>
        <div className="categories">
          {popular.map(c => <button key={c} onClick={() => searchLive(c)}>{c}</button>)}
        </div>
        <p className="note">Live prices from Amazon · Flipkart · Myntra · Nykaa · Meesho</p>

      </section>)}
      {page === 'home' && error && <p className="error">{error}</p>}
      {page === 'home' && live && (
        <section className="live-results">
          <h2>Live prices{live.query ? ` for “${live.query}”` : ''}</h2>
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
          {live.listings && live.listings.length === 0 && <p>No live listings found. Try a clearer product name.</p>}
          {live.listings && groupListings(live.listings, live.query)
            .filter(g => platformFilter === 'All' || g.offers.some(o => o.retailer === platformFilter))
            .sort((a, b) => liveSort === 'lowest' ? a.min - b.min : liveSort === 'highest' ? b.min - a.min : b.offers.length - a.offers.length || a.min - b.min)
            .map(g => (
            <div className="live-card group-card" key={g.key}>
              {g.image && <img src={g.image} alt="" />}
              <div className="group-main"><strong>{g.title}</strong>
                {g.offers.filter(o => platformFilter === 'All' || o.retailer === platformFilter).map(o => (
                  <p key={o.id} className="offer-row"><span>{o.retailer}</span><span>{inr(o.price)}{o.mrp && o.mrp > o.price ? ` · MRP ${inr(o.mrp)}` : ''}{o.rating ? ` · ★ ${Number(o.rating).toFixed(1)}` : ''}{o.price === g.min && <span className="badge">Cheapest</span>}</span><a href={affiliateUrl(o.url, o.retailer)} target="_blank" rel="noreferrer">View deal →</a></p>
                ))}
              </div>
            </div>
          ))}
          {live.checkedAt && <p className="note">Checked {new Date(live.checkedAt).toLocaleString('en-IN')}{live.cached ? ' · cached result' : ''}. Prices can change; confirm on the store page before buying.</p>}
        </section>
      )}
      {page === 'wishlist' && (
        <section className="wishlist" id="wishlist-section">
          <div className="wishlist-head"><h2>❤️ Your wishlist</h2><button className="nav-btn" onClick={() => setPage('home')}>← Back to shopping</button></div>{wishlist.length === 0 && <p>Your wishlist is empty. Search a product and tap the heart to save it here.</p>}
          {wishlist.map(id => savedItems[id]).filter(Boolean).map(l => (<div className="wishlist-item" key={l.id}>{l.image && <img src={l.image} alt="" />}<div><strong>{l.title}</strong><br />{l.retailer} · {inr(l.price)}</div><a href={affiliateUrl(l.url, l.retailer)} target="_blank" rel="noreferrer">View deal →</a><button className="nav-btn" onClick={() => toggleWish(l.id)}>Remove</button></div>))}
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
      <footer>Built by Meenu · Live prices from Amazon, Flipkart, Myntra, Nykaa and Meesho · Prices can change, confirm before buying · As an Amazon Associate I earn from qualifying purchases. We may earn a commission when you buy through links on this site, at no extra cost to you. · <button className="link-btn" onClick={viewStats}>Stats</button></footer>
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