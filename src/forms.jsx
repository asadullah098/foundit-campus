import { useState } from 'react';
import { Clipboard, KeyRound, MapPin, Send } from 'lucide-react';
import { categories } from '../shared/catalog.js';
import { preparePhoto, request } from './api.js';
import { Feedback, ItemPhoto, Modal, Status } from './components.jsx';

function localDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function PostDialog({ close, onCreated }) {
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const { photo, ...fields } = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const result = await request('/items', {
        method: 'POST', body: { ...fields, photo: await preparePhoto(photo) },
      });
      onCreated(result);
      setDone(result);
    } catch (exception) {
      setError(exception.message);
    } finally {
      setBusy(false);
    }
  }

  return <Modal title={done ? 'Your item is on the board' : 'Post a found item'} close={close}>
    {done ? <div className="stack">
      <p>Save this private access code. It lets you review claims and record the return from any browser.</p>
      <label>Listing access code<input readOnly value={done.accessCode} onFocus={event => event.target.select()} /></label>
      <button className="button secondary" onClick={async () => {
        try {
          await navigator.clipboard.writeText(done.accessCode);
          setCopied(true);
        } catch {
          setError('Select the access code and copy it manually.');
        }
      }}><Clipboard size={17} />{copied ? 'Copied' : 'Copy access code'}</button>
      <Feedback error={error} />
      <button className="button primary" onClick={close}>Back to the board</button>
    </div> : <form className="stack" onSubmit={submit}>
      <label>Item name<input name="title" required minLength={3} maxLength={70} placeholder="e.g. Black wireless headphones" /></label>
      <div className="form-row">
        <div className="form-field">
          <label htmlFor="post-category">Category</label>
          <select id="post-category" name="category" required defaultValue=""><option value="" disabled>Choose a category</option>{categories.map(value => <option key={value}>{value}</option>)}</select>
        </div>
        <label>Date found<input name="foundOn" type="date" required defaultValue={localDate()} max={localDate()} /></label>
      </div>
      <label>Found at<input name="location" required minLength={2} maxLength={70} placeholder="e.g. Main Library" /></label>
      <label>Description<textarea name="description" required minLength={8} maxLength={500} rows={3} placeholder="Describe the item. Keep one identifying detail private." /></label>
      <label>Photo <span className="optional">(optional)</span><input name="photo" type="file" accept="image/*" /></label>
      <Feedback error={error} />
      <button className="button primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish listing'}</button>
    </form>}
  </Modal>;
}

export function DetailDialog({ item, initialCode, close, onUpdate, onCode }) {
  const [section, setSection] = useState(initialCode ? 'manage' : 'claim');
  const [code, setCode] = useState(initialCode ?? '');
  const [claims, setClaims] = useState(null);
  const [screenError, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const path = `/items/${item._id}`;

  async function run(task) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
    } catch (exception) {
      setError(exception.message);
    } finally {
      setBusy(false);
    }
  }

  function switchSection(next) {
    setSection(next);
    setError('');
    setNotice('');
  }

  return <Modal title={item.title} close={close} wide>
    <div className="detail-intro">
      <div className="detail-photo"><ItemPhoto item={item} lazy={false} /></div>
      <div className="detail-copy">
        <Status item={item} />
        <p className="detail-location"><MapPin size={17} />{item.location} · {item.foundOn}</p>
        <p>{item.description}</p>
      </div>
    </div>
    <div className="segments detail-tabs" aria-label="Listing actions">
      <button aria-pressed={section === 'claim'} disabled={busy} onClick={() => switchSection('claim')}>Claim item</button>
      <button aria-pressed={section === 'manage'} disabled={busy} onClick={() => switchSection('manage')}><KeyRound size={16} /> Manage listing</button>
    </div>
    {section === 'claim' && !item.returnedAt && !notice && <form className="stack" onSubmit={event => {
      event.preventDefault();
      const body = Object.fromEntries(new FormData(event.currentTarget));
      run(async () => {
        onUpdate(await request(`${path}/claims`, { method: 'POST', body }));
        setNotice('Claim sent. The finder can review your details and contact you by email.');
      });
    }}>
      <div className="form-row">
        <label>Your name<input name="name" required minLength={2} maxLength={60} autoComplete="name" /></label>
        <label>Your email<input name="email" type="email" required maxLength={120} autoComplete="email" /></label>
      </div>
      <label>How can the finder tell it’s yours?<textarea name="evidence" required minLength={8} maxLength={500} rows={3} placeholder="Describe a sticker, mark, or other detail only you would know." /></label>
      <button className="button primary" disabled={busy}><Send size={17} />{busy ? 'Sending…' : 'Send claim'}</button>
    </form>}
    {section === 'claim' && item.returnedAt && <p>This item has been returned to its owner.</p>}
    {section === 'manage' && !claims && <form className="stack" onSubmit={event => {
      event.preventDefault();
      run(async () => {
        const result = await request(`${path}/claims`, { code: code.trim() });
        onCode(item._id, code.trim());
        setClaims(result);
      });
    }}>
      <label>Listing access code<input type="password" required value={code} onChange={event => setCode(event.target.value)} autoComplete="off" /></label>
      <button className="button primary" disabled={busy}>{busy ? 'Opening…' : 'Review claims'}</button>
    </form>}
    {section === 'manage' && claims && <div className="stack">
      {claims.claims.length === 0 && <p>No claims have been submitted yet.</p>}
      {claims.claims.map(claim => <article className="claim-entry" key={claim._id}>
        <strong>{claim.name}</strong>
        <p>{claim.evidence}</p>
        <a href={`mailto:${encodeURIComponent(claim.email)}`}>{claim.email}</a>
        {claims.approvedClaimId === claim._id && <p>Approved for return</p>}
        {!item.returnedAt && <button className="button secondary" disabled={busy} onClick={() => run(async () => {
          onUpdate(await request(`${path}/return`, { method: 'POST', code: code.trim(), body: { claimId: claim._id } }));
          setClaims(previous => ({ ...previous, approvedClaimId: claim._id }));
          setNotice('Return recorded. This listing is now closed.');
        })}>Confirm return to {claim.name}</button>}
      </article>)}
    </div>}
    <Feedback error={screenError} notice={notice} />
  </Modal>;
}
