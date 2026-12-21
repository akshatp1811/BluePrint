import React, { useState } from 'react';

const statuses = [['new', 'New', 'Waiting for a first look'], ['read', 'Read', 'Opened, still active'], ['closed', 'Closed', 'Nothing left to do']];
const statusLabel = status => statuses.find(([id]) => id === status)?.[1] || status;

export default function Enquiries({ data, busy, onStatus, onRefresh }) {
  const [status, setStatus] = useState('all'), [discipline, setDiscipline] = useState(''), [search, setSearch] = useState(''), [selectedId, setSelectedId] = useState(null);
  if (!data) return <section className="panel"><p>Loading enquiries…</p></section>;
  const { items, counts, emailConfigured } = data;
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const disciplines = [...new Set(items.map(item => item.discipline))].sort();
  const term = search.trim().toLowerCase();
  const visible = items.filter(item => (status === 'all' || item.status === status) && (!discipline || item.discipline === discipline) && (!term || [item.name, item.email, item.message].some(text => text.toLowerCase().includes(term))));
  const selected = items.find(item => item.id === selectedId);
  const open = item => { setSelectedId(item.id); if (item.status === 'new') onStatus(item.id, 'read'); };
  return <>
    <div className="stats enquiry-stats">{[['all', 'All enquiries', 'Everything received'], ...statuses].map(([id, text, hint]) => <button key={id} className={status === id ? 'selected' : ''} aria-pressed={status === id} onClick={() => setStatus(id)}><small>{text.toUpperCase()}</small><strong>{id === 'all' ? total : counts[id] || 0}</strong><span>{hint}</span></button>)}</div>
    <div className="enquiry-tools"><input aria-label="Search enquiries" placeholder="Search name, email or message…" value={search} onChange={e => setSearch(e.target.value)} /><select aria-label="Filter by discipline" value={discipline} onChange={e => setDiscipline(e.target.value)}><option value="">All disciplines</option>{disciplines.map(name => <option key={name}>{name}</option>)}</select><button disabled={busy} onClick={onRefresh}>Refresh</button></div>
    {total > items.length && <p className="help">Showing the latest {items.length} of {total} enquiries.</p>}
    <div className="project-workspace enquiry-workspace">
      <section className="project-list" aria-label="Enquiries">{visible.map(item => <button key={item.id} className={selectedId === item.id ? 'selected' : ''} onClick={() => open(item)}><span className="enquiry-summary"><strong className={item.status === 'new' ? 'unread' : ''}>{item.name}</strong><small>{item.discipline} · {new Date(item.created_at).toLocaleDateString()}</small></span><span className={`enquiry-status ${item.status}`}>{statusLabel(item.status)}</span></button>)}{!visible.length && <p className="enquiry-empty">{total ? 'No enquiries match these filters.' : 'No enquiries yet. Messages from the website form will appear here.'}</p>}</section>
      <section className="panel">{selected ? <article className="enquiry-detail">
        <span className="eyebrow">ENQUIRY #{selected.id}</span><h2>{selected.name}</h2>
        <dl className="enquiry-fields"><div><dt>Name</dt><dd>{selected.name}</dd></div><div><dt>Email</dt><dd><a href={`mailto:${selected.email}`}>{selected.email}</a></dd></div><div><dt>Discipline</dt><dd>{selected.discipline}</dd></div><div><dt>Received</dt><dd>{new Date(selected.created_at).toLocaleString()}</dd></div></dl>
        <h3>Message</h3><p className="enquiry-message">{selected.message}</p>
        <div className="enquiry-actions"><a className="button primary" href={`mailto:${selected.email}?subject=${encodeURIComponent(`Your ${selected.discipline} enquiry`)}`}>Reply by email</a><label>Status<select disabled={busy} value={selected.status} onChange={e => onStatus(selected.id, e.target.value)}>{statuses.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label></div>
      </article> : <p>Select an enquiry to read the full message.</p>}</section>
    </div>
    {!emailConfigured && <p className="help">Email alerts are not configured, so new enquiries appear only on this page.</p>}
  </>;
}
