import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowDown, ArrowUpRight, CircleCheck, Compass, Grid2X2, KeyRound,
  MapPin, Moon, Plus, Search, SlidersHorizontal, Sparkles, Sun, X,
} from 'lucide-react';
import { categories, itemStatus } from '../shared/catalog.js';
import { readSetting, request, saveSetting } from './api.js';
import { Feedback, ItemCard } from './components.jsx';
import { DetailDialog, PostDialog } from './forms.jsx';
import './styles.css';

function Brand() {
  return <a className="brand" href="#top" aria-label="FoundIt home"><span className="brand-icon"><Compass size={22} /></span>Found<span>It</span></a>;
}

function Hero() {
  return <section className="hero" aria-labelledby="page-title">
    <div className="hero-copy">
      <p className="eyebrow hero-label"><MapPin size={15} /> Campus lost & found</p>
      <h1 id="page-title">Lost something?<br /><em>Find it here.</em></h1>
      <p className="hero-description">Your campus lost and found. Browse what’s been picked up or help someone get their things back.</p>
      <a className="button primary hero-button" href="#board">Browse found items <ArrowDown size={17} /></a>
    </div>
    <div className="hero-scene" aria-hidden="true">
      <div className="scene-orbit orbit-one" />
      <div className="scene-orbit orbit-two" />
      <Sparkles className="scene-sparkle" size={43} strokeWidth={1.3} />
      <div className="polaroid photo-bottle"><img alt="" src="/photos/bottle.jpg" /></div>
      <div className="polaroid photo-keys"><img alt="" src="/photos/keys.jpg" /></div>
      <div className="polaroid photo-headphones"><img alt="" src="/photos/headphones.jpg" /><span><MapPin size={12} /> Main Library</span></div>
      <span className="scene-tag"><CircleCheck size={16} /> Found on campus</span>
    </div>
  </section>;
}

function App() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [mine, setMine] = useState(false);
  const [activeId, setActiveId] = useState('');
  const [posting, setPosting] = useState(false);
  const [codes, setCodes] = useState(() => readSetting('foundit-codes', {}));
  const [theme, setTheme] = useState(() => readSetting('foundit-theme', 'light'));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveSetting('foundit-theme', theme);
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();
    request('/items', { signal: controller.signal })
      .then(setItems)
      .catch(error => { if (!controller.signal.aborted) setLoadError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);

  function rememberCode(id, code) {
    setCodes(previous => {
      const updated = { ...previous, [id]: code };
      saveSetting('foundit-codes', updated);
      return updated;
    });
  }

  function resetFilters() {
    setQuery('');
    setCategory('');
    setStatus('');
  }

  function changeBoard(next) {
    if (next !== mine) resetFilters();
    setMine(next);
  }

  const term = query.trim().toLowerCase();
  const visible = items.filter(item =>
    (!mine || codes[item._id]) && (!category || item.category === category) &&
    (!status || itemStatus(item) === status) &&
    [item.title, item.location, item.category].some(value => value.toLowerCase().includes(term))
  );
  const activeItem = items.find(item => item._id === activeId);
  const dark = theme === 'dark';

  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header" id="top">
      <div className="shell header-content">
        <Brand />
        <nav aria-label="Main navigation">
          <a className={!mine ? 'nav-active' : ''} href="#board" onClick={() => changeBoard(false)}><Grid2X2 size={16} /> Browse</a>
          <a className={mine ? 'nav-active' : ''} href="#board" onClick={() => changeBoard(true)}><KeyRound size={16} /> My listings</a>
        </nav>
        <div className="header-actions">
          <button className="icon-button theme-button" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => setTheme(dark ? 'light' : 'dark')}>
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <button className="button primary post-button" disabled={loading} onClick={() => setPosting(true)}><Plus size={18} /><span>Post an item</span></button>
        </div>
      </div>
    </header>
    <main className="shell" id="main">
      <Hero />
      <section className="board" id="board" aria-labelledby="board-title">
        <div className="board-heading">
          <div><h2 id="board-title">{mine ? 'My listings' : 'Found items'}</h2><p>{mine ? 'Review claims and record returns.' : 'See what’s been found around campus.'}</p></div>
          {!loading && !loadError && <p className="result-count" role="status">{visible.length} {visible.length === 1 ? 'item' : 'items'}</p>}
        </div>
        <div className="filters">
          <div className="search"><Search size={20} /><input type="search" aria-label="Search found items" placeholder="Search items or locations…" value={query} onChange={event => setQuery(event.target.value)} />{query && <button aria-label="Clear search" className="icon-button" onClick={() => setQuery('')}><X size={17} /></button>}</div>
          <div className="filter-select"><Grid2X2 size={17} /><select aria-label="Filter by category" value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>{categories.map(value => <option key={value}>{value}</option>)}</select></div>
          <div className="filter-select"><SlidersHorizontal size={17} /><select aria-label="Filter by status" value={status} onChange={event => setStatus(event.target.value)}><option value="">Any status</option>{['Available', 'Claim pending', 'Returned'].map(value => <option key={value}>{value}</option>)}</select></div>
        </div>
        {loading && <div className="item-grid loading-grid" role="status" aria-label="Loading items">{[1, 2, 3].map(value => <div key={value} className="skeleton" />)}</div>}
        {loadError && <div className="empty"><Feedback error={loadError} /><button className="button secondary" onClick={() => { setLoading(true); setLoadError(''); setAttempt(attempt + 1); }}>Try again</button></div>}
        {!loading && !loadError && (visible.length ? <div className="item-grid">{visible.map(item => <ItemCard item={item} open={setActiveId} key={item._id} />)}</div> : <div className="empty">
          <Search size={28} /><h3>{query || category || status ? 'No matching items' : mine ? 'You haven’t added a listing yet' : 'The board is empty'}</h3>
          {query || category || status
            ? <button className="button secondary" onClick={resetFilters}>Clear filters</button>
            : <button className="button primary" onClick={() => setPosting(true)}><Plus size={17} /> Post an item</button>}
        </div>)}
      </section>
    </main>
    <footer className="shell site-footer"><Brand /><a href="#main">Back to top <ArrowUpRight size={16} /></a></footer>
    {posting && <PostDialog close={() => setPosting(false)} onCreated={({ item, accessCode }) => {
      setItems(previous => [item, ...previous]);
      rememberCode(item._id, accessCode);
      resetFilters();
      if (loadError) {
        setLoadError('');
        setAttempt(attempt + 1);
      }
    }} />}
    {activeItem && <DetailDialog key={activeId} item={activeItem} initialCode={codes[activeId]} close={() => setActiveId('')}
      onUpdate={updated => setItems(previous => previous.map(item => item._id === updated._id ? updated : item))}
      onCode={rememberCode} />}
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
