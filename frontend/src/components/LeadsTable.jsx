import React, { useMemo, useState } from 'react';
import { Search, Phone, ChevronUp, ChevronDown, Check, LoaderCircle } from 'lucide-react';
import { formatDateTime } from '../utils/format.js';
import EmptyState from './EmptyState.jsx';

const COLUMNS = [
  { key: 'phoneNumber', label: 'Phone' },
  { key: 'uniqueId', label: 'Username' },
  { key: 'mentionCount', label: 'Seen' },
  { key: 'status', label: 'Pipeline', sortable: false },
  { key: 'notes', label: 'CRM notes', sortable: false },
  { key: 'lastSeen', label: 'Last seen' },
];

const STATUSES = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'converted', label: 'Converted' },
  { value: 'archived', label: 'Archived' },
];

export default function LeadsTable({ leads, onUpdateLead }) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('lastSeen');
  const [sortDir, setSortDir] = useState('desc');
  const [noteDrafts, setNoteDrafts] = useState({});
  const [savingPhone, setSavingPhone] = useState('');
  const [updateError, setUpdateError] = useState('');
  const [savedPhone, setSavedPhone] = useState('');

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((direction) => (direction === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const rows = useMemo(() => {
    let data = leads;
    if (query.trim()) {
      const search = query.trim().toLowerCase();
      data = data.filter((lead) =>
        String(lead.phoneNumber || '').includes(search)
        || String(lead.uniqueId || '').toLowerCase().includes(search)
        || String(lead.notes || '').toLowerCase().includes(search)
        || (Array.isArray(lead.tags) && lead.tags.some((tag) => String(tag).toLowerCase().includes(search)))
      );
    }
    return [...data].sort((left, right) => {
      let a = left[sortKey] ?? '';
      let b = right[sortKey] ?? '';
      if (sortKey === 'lastSeen' || sortKey === 'firstSeen') {
        a = new Date(a).getTime() || 0;
        b = new Date(b).getTime() || 0;
      }
      if (typeof a === 'string') {
        return sortDir === 'asc' ? a.localeCompare(String(b)) : String(b).localeCompare(a);
      }
      return sortDir === 'asc' ? a - Number(b) : Number(b) - a;
    });
  }, [leads, query, sortKey, sortDir]);

  async function saveLead(phoneNumber, updates) {
    if (!onUpdateLead) return;
    setUpdateError('');
    setSavedPhone('');
    setSavingPhone(phoneNumber);
    try {
      await onUpdateLead(phoneNumber, updates);
      setSavedPhone(phoneNumber);
    } catch (error) {
      setUpdateError(error.message || 'Unable to update this lead.');
    } finally {
      setSavingPhone('');
    }
  }

  async function saveNotes(lead) {
    const notes = noteDrafts[lead.phoneNumber] ?? lead.notes ?? '';
    if (notes === (lead.notes || '')) return;
    await saveLead(lead.phoneNumber, { notes });
  }

  const statusCounts = useMemo(() => STATUSES.map((status) => ({
    ...status,
    count: leads.filter((lead) => (lead.status || 'new') === status.value).length,
  })), [leads]);

  return (
    <div className="pane">
      <div className="toolbar">
        <div className="search-box">
          <Search size={14} />
          <input placeholder="Search phone, username, notes or tags…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </div>

      <div className="pane-header">
        <span>Lead CRM</span>
        <span className="pane-count">{rows.length}</span>
      </div>

      <div className="crm-pipeline-summary">
        {statusCounts.map((status) => (
          <span key={status.value}><strong>{status.count}</strong> {status.label}</span>
        ))}
      </div>

      {updateError && <p className="crm-update-error" role="alert">{updateError}</p>}

      <div className="pane-scroll">
        {rows.length === 0 ? (
          <EmptyState
            icon={<Phone size={30} />}
            title={leads.length === 0 ? 'No leads yet' : 'No leads match your search'}
            subtitle={
              leads.length === 0
                ? 'Phone numbers detected in monitored comments will appear here. Only contact people when they have clearly opted in.'
                : 'Try a different search term.'
            }
          />
        ) : (
          <table className="leads-table">
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column.key} onClick={column.sortable === false ? undefined : () => toggleSort(column.key)}>
                    {column.label}{' '}
                    {sortKey === column.key ? (
                      sortDir === 'asc' ? (
                        <ChevronUp size={11} style={{ display: 'inline' }} />
                      ) : (
                        <ChevronDown size={11} style={{ display: 'inline' }} />
                      )
                    ) : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((lead) => {
                const notes = noteDrafts[lead.phoneNumber] ?? lead.notes ?? '';
                return (
                  <tr key={lead.phoneNumber}>
                    <td className="phone-value">{lead.phoneNumber}</td>
                    <td>@{lead.uniqueId}</td>
                    <td><span className="mention-badge">×{lead.mentionCount}</span></td>
                    <td>
                      <select
                        className="crm-status-select"
                        value={lead.status || 'new'}
                        disabled={savingPhone === lead.phoneNumber || !onUpdateLead}
                        onChange={(event) => saveLead(lead.phoneNumber, { status: event.target.value })}
                        aria-label={`Pipeline status for ${lead.phoneNumber}`}
                      >
                        {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                      </select>
                    </td>
                    <td>
                      <div className="crm-note-editor">
                        <input
                          value={notes}
                          maxLength={1000}
                          placeholder="Add a note…"
                          disabled={!onUpdateLead}
                          aria-label={`CRM notes for ${lead.phoneNumber}`}
                          onChange={(event) => setNoteDrafts((previous) => ({ ...previous, [lead.phoneNumber]: event.target.value }))}
                          onBlur={() => saveNotes(lead)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') event.currentTarget.blur();
                          }}
                        />
                        {savingPhone === lead.phoneNumber ? <LoaderCircle size={13} className="is-spinning" /> : null}
                        {savedPhone === lead.phoneNumber ? <Check size={13} className="crm-saved-icon" /> : null}
                      </div>
                    </td>
                    <td>{formatDateTime(lead.lastSeen)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <div className="crm-footer">CRM fields are stored with the lead record. Respect opt-in and applicable privacy requirements before contacting commenters.</div>
    </div>
  );
}
