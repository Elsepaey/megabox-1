import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../../context/LanguageContext';
import casesAdmin from '../../../services/admin/referralCasesAdmin';
import { apiErrorMessage, apiErrorStatus } from '../../../services/admin/adminApi';
import { AdminCard, AdminModal, AdminTable, FilterBar } from '../_shared/AdminUI';
import { formatDate } from '../_shared/formatters';
import useAdminList from '../_shared/useAdminList';

const initial = { state: 'open', sort: 'priority', priority: '', assignedTo: '', escalated: '' };
const priorities = ['low', 'normal', 'high', 'urgent'];

function CaseEditor({ row, onClose, onSaved, onConflict }) {
    const { t } = useLanguage();
    const tr = key => t(`adminReferralCases.${key}`);
    const [assignedTo, setAssignedTo] = useState(row.assignedTo || '');
    const [priority, setPriority] = useState(row.priority);
    const [dueAt, setDueAt] = useState(row.dueAt ? new Date(new Date(row.dueAt).getTime() - new Date(row.dueAt).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
    const [notes, setNotes] = useState(row.notes || '');
    const [escalationAccountId, setEscalationAccountId] = useState(row.escalationAccountId || '');
    const [reason, setReason] = useState('');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const command = useRef(null);
    const submit = async event => {
        event.preventDefault();
        if (pending || reason.trim().length < 3) return;
        const body = { revision: row.revision, assignedTo: assignedTo.trim() || null, priority,
            dueAt: dueAt ? new Date(dueAt).toISOString() : null, notes: notes.trim(),
            escalationAccountId: escalationAccountId || null, reason: reason.trim() };
        const signature = JSON.stringify(body);
        if (command.current?.signature !== signature) command.current = { signature, requestId: crypto.randomUUID() };
        setPending(true); setError('');
        try {
            await casesAdmin.update(row.id, { ...body, requestId: command.current.requestId });
            onSaved();
        } catch (err) {
            if (apiErrorStatus(err) === 409) onConflict();
            else setError(apiErrorMessage(err, tr('failed')));
        } finally { setPending(false); }
    };
    return <AdminModal open title={tr('edit')} onClose={pending ? undefined : onClose}>
        <form className="admin-form" onSubmit={submit}>
            <p>{tr('escalationHint')}</p>
            <label className="admin-field"><span className="admin-field__label">{tr('assignee')}</span><input className="admin-input" dir="ltr" pattern="[a-fA-F0-9]{24}" value={assignedTo} onChange={e => setAssignedTo(e.target.value)} /></label>
            <label className="admin-field"><span className="admin-field__label">{tr('priority')}</span><select className="admin-input" value={priority} onChange={e => setPriority(e.target.value)}>{priorities.map(value => <option key={value} value={value}>{tr(value)}</option>)}</select></label>
            <label className="admin-field"><span className="admin-field__label">{tr('dueAt')}</span><input className="admin-input" type="datetime-local" value={dueAt} onChange={e => setDueAt(e.target.value)} /></label>
            <label className="admin-field"><span className="admin-field__label">{tr('notes')}</span><textarea className="admin-input" maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} /></label>
            <label className="admin-field"><span className="admin-field__label">{tr('escalation')}</span><select className="admin-input" value={escalationAccountId} onChange={e => setEscalationAccountId(e.target.value)}><option value="">{tr('none')}</option><option value={row.inviterId}>{tr('inviter')} — {row.inviterId}</option><option value={row.inviteeId}>{tr('invitee')} — {row.inviteeId}</option></select></label>
            <label className="admin-field"><span className="admin-field__label">{tr('reason')}</span><textarea className="admin-input" required minLength={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>
            {error && <p role="alert">{error}</p>}
            <div className="referral-actions"><button type="button" className="admin-btn admin-btn--secondary" onClick={onClose} disabled={pending}>{tr('cancel')}</button><button className="admin-btn admin-btn--primary" disabled={pending || reason.trim().length < 3}>{pending ? tr('saving') : tr('save')}</button></div>
        </form>
    </AdminModal>;
}

export default function ReferralCases({ scope, can, onInspect }) {
    const { t, language } = useLanguage();
    const tr = key => t(`adminReferralCases.${key}`);
    const [editing, setEditing] = useState(null);
    const [conflict, setConflict] = useState(false);
    const list = useAdminList(`referral-cases:${scope}`, casesAdmin.list, { initialFilters: initial });
    const options = values => values.map(value => ({ value, label: tr(value) }));
    const fields = [
        { key: 'state', label: tr('state'), type: 'select', options: options(['open', 'closed', 'all']) },
        { key: 'sort', label: tr('sort'), type: 'select', options: options(['priority', 'oldest', 'newest']) },
        { key: 'priority', label: tr('priority'), type: 'select', options: options(priorities) },
        { key: 'assignedTo', label: tr('assigneeFilter'), type: 'text' },
        { key: 'escalated', label: tr('escalation'), type: 'select', options: options(['yes', 'no']) },
    ];
    const columns = [
        { key: 'id', header: tr('case'), render: row => <bdi>{row.id}</bdi> },
        { key: 'openedAt', header: tr('openedAt'), render: row => formatDate(row.openedAt, language) },
        { key: 'priority', header: tr('priority'), render: row => tr(row.priority) },
        { key: 'assignedTo', header: tr('assignee'), render: row => <bdi>{row.assignedTo || '—'}</bdi> },
        { key: 'dueAt', header: tr('dueAt'), render: row => row.dueAt ? formatDate(row.dueAt, language) : '—' },
        { key: 'status', header: tr('state'), render: row => tr(row.reviewOpen ? 'open' : 'closed') },
        { key: 'notes', header: tr('notes'), render: row => row.notes || '—' },
        { key: 'escalation', header: tr('escalation'), render: row => row.escalationAccountId ? <Link to={`/Owner/Users/${encodeURIComponent(row.escalationAccountId)}`}>{tr('moderation')} <bdi>{row.escalationAccountId}</bdi></Link> : '—' },
        { key: 'actions', header: tr('actions'), render: row => <div className="referral-actions"><button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => onInspect(row.inviteeId)}>{tr('inspect')}</button>{row.reviewOpen && can('review') && <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => { setConflict(false); setEditing(row); }}>{tr('edit')}</button>}</div> },
    ];
    return <AdminCard title={tr('title')}>
        <p>{tr('queueHint')}</p>
        <FilterBar fields={fields} values={list.filters} onChange={list.setFilter} onReset={list.resetFilters} />
        {conflict && <p role="alert">{tr('conflict')}</p>}
        <AdminTable columns={columns} rows={list.rows} rowKey="id" loading={list.isLoading} error={list.error} onRetry={list.refetch} meta={list.meta} onPageChange={list.setPage} />
        {editing && <CaseEditor row={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.refetch(); }} onConflict={() => { setEditing(null); setConflict(true); list.refetch(); }} />}
    </AdminCard>;
}
