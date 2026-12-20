import { useEffect, useRef } from 'react';
import { ArrowRight, CalendarDays, CircleCheck, MapPin, PackageOpen, X } from 'lucide-react';
import { itemStatus } from '../shared/catalog.js';

const displayDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function ItemPhoto({ item, lazy = true }) {
  const source = item.hasPhoto ? `/api/items/${item._id}/photo` : item.samplePhoto && `/photos/${item.samplePhoto}.jpg`;
  return source ? <img src={source} alt="" loading={lazy ? 'lazy' : 'eager'} /> : <PackageOpen size={52} />;
}

export function Status({ item }) {
  const status = itemStatus(item);
  return <span className={`badge ${status.toLowerCase().replace(' ', '-')}`}>
    {status === 'Returned' ? <CircleCheck size={13} /> : <span className="status-dot" />}
    {status}
  </span>;
}

export function ItemCard({ item, open }) {
  return <article className="card">
    <div className="card-photo"><ItemPhoto item={item} /><Status item={item} /></div>
    <div className="card-copy">
      <div className="eyebrow category">{item.category}</div>
      <h3><button className="card-link" onClick={() => open(item._id)}>{item.title}</button></h3>
      <div className="card-meta">
        <span><MapPin size={15} />{item.location}</span>
        <time dateTime={item.foundOn}><CalendarDays size={15} />{displayDate.format(new Date(item.foundOn))}</time>
      </div>
      <ArrowRight className="card-arrow" size={17} aria-hidden="true" />
    </div>
  </article>;
}

export function Modal({ title, close, children, wide }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return <dialog className={wide ? 'modal wide' : 'modal'} ref={dialog} aria-labelledby="dialog-title"
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <div className="modal-heading">
      <h2 id="dialog-title">{title}</h2>
      <button className="icon-button" onClick={close} aria-label="Close dialog"><X size={21} /></button>
    </div>
    {children}
  </dialog>;
}

export function Feedback({ error, notice }) {
  return <>
    {error && <p className="feedback error" role="alert">{error}</p>}
    {notice && <p className="feedback notice" role="status">{notice}</p>}
  </>;
}
