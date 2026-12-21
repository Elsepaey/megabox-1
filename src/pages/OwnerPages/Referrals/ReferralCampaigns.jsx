import React, { useRef, useState } from 'react';
import { useQuery } from 'react-query';
import { useLanguage } from '../../../context/LanguageContext';
import referralCampaignsAdmin from '../../../services/admin/referralCampaignsAdmin';
import { apiErrorMessage, apiErrorStatus } from '../../../services/admin/adminApi';
import { AdminCard, ErrorState, LoadingState } from '../_shared/AdminUI';

const localDate = value => {
    if (!value) return '';
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 23);
};
const makeId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('');
const empty = () => ({ id: makeId(), revision: 0, name: '', priority: '0', inviterIds: '', startsAt: '', endsAt: '', rate: '', durationDays: '', maxEnrollments: '0', budgetUsd: '0', reason: '' });
const editable = row => ({ ...row, priority: String(row.priority), inviterIds: row.inviterIds.join('\n'),
    startsAt: localDate(row.startsAt), endsAt: localDate(row.endsAt), rate: row.rateBps == null ? '' : String(row.rateBps / 100),
    durationDays: row.durationDays == null ? '' : String(row.durationDays), maxEnrollments: String(row.maxEnrollments), reason: '' });

export default function ReferralCampaigns({ scope, can }) {
    const { t } = useLanguage();
    const tr = key => t(`adminReferralCampaigns.${key}`);
    const [form, setForm] = useState(null);
    const [preview, setPreview] = useState(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [busy, setBusy] = useState(false);
    const [historyId, setHistoryId] = useState('');
    const command = useRef(null);
    const list = useQuery(['referral-campaigns', scope], referralCampaignsAdmin.list, { retry: false, cacheTime: 0 });
    const history = useQuery(['referral-campaign-history', scope, historyId], () => referralCampaignsAdmin.history(historyId),
        { enabled: !!historyId && can('audit'), retry: false, cacheTime: 0 });
    const update = (key, value) => { setForm(current => ({ ...current, [key]: value })); setPreview(null); setError(''); };
    const start = row => { setForm(row ? editable(row) : empty()); setPreview(null); setError(''); setNotice(''); command.current = null; };
    const body = () => {
        const ids = form.inviterIds.split(/[\s,]+/).filter(Boolean).map(id => id.toLowerCase());
        const rate = form.rate === '' ? null : Number(form.rate);
        const integer = (value, min, max) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max;
        if (!form.name.trim() || form.name.trim().length > 100 || !integer(form.priority, 0, 1000000) ||
            ids.length > 1000 || new Set(ids).size !== ids.length || ids.some(id => !/^[a-f0-9]{24}$/.test(id)) ||
            !form.startsAt || !form.endsAt || !(new Date(form.startsAt) < new Date(form.endsAt)) ||
            (rate !== null && (!/^\d{1,3}(?:\.\d{1,2})?$/.test(form.rate) || rate > 100)) ||
            (form.durationDays !== '' && !integer(form.durationDays, 1, 3650)) || !integer(form.maxEnrollments, 0, 1000000) ||
            !/^(?:0|[1-9]\d{0,22})(?:\.\d{1,10})?$/.test(form.budgetUsd) || form.reason.trim().length < 3 || form.reason.trim().length > 500) return null;
        const payload = { revision: form.revision, name: form.name.trim(), priority: Number(form.priority), inviterIds: ids,
            startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(),
            rateBps: rate === null ? null : Math.round(rate * 100), durationDays: form.durationDays === '' ? null : Number(form.durationDays),
            maxEnrollments: Number(form.maxEnrollments), budgetUsd: form.budgetUsd, reason: form.reason.trim() };
        const signature = JSON.stringify(payload);
        if (command.current?.signature !== signature) command.current = { signature, requestId: crypto.randomUUID() };
        return { ...payload, requestId: command.current.requestId };
    };
    const inspect = async event => {
        event.preventDefault();
        const payload = body();
        if (!payload) { setError(tr('validation')); return; }
        setBusy(true); setError(''); setPreview(null);
        try { setPreview({ result: await referralCampaignsAdmin.preview(form.id, payload), payload }); }
        catch (err) { setError(apiErrorStatus(err) === 409 ? tr('stale') : apiErrorMessage(err) || tr('failed')); }
        finally { setBusy(false); }
    };
    const publish = async () => {
        if (!preview || preview.result.conflicts.length || busy) return;
        setBusy(true); setError('');
        try {
            await referralCampaignsAdmin.publish(form.id, preview.payload);
            setForm(null); setPreview(null); setNotice('saved'); list.refetch();
            if (historyId === form.id) history.refetch();
        } catch (err) { setError(apiErrorStatus(err) === 409 ? tr('stale') : apiErrorMessage(err) || tr('failed')); }
        finally { setBusy(false); }
    };
    const field = (key, label, props = {}) => <label className="admin-field"><span className="admin-field__label">{tr(label)}</span>
        <input className="admin-input" value={form[key]} onChange={event => update(key, event.target.value)} {...props} /></label>;
    return <>
        <AdminCard title={tr('title')}>
            <div className="referral-campaigns">
            <p>{tr('softHint')}</p>
            <button className="admin-btn admin-btn--primary" type="button" disabled={busy} onClick={() => start(null)}>{tr('create')}</button>
            {notice && <p role="status">{tr(notice)}</p>}
            {list.isLoading ? <LoadingState /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : !list.data?.length ? <p>{tr('empty')}</p> :
                <div>{list.data.map(row => <article key={row.id} className="referral-history__event">
                    <h3><bdi>{row.name}</bdi> · {tr('revision')} {row.revision}</h3>
                    <p><bdi>{row.startsAt} — {row.endsAt}</bdi> · {tr('priority')}: {row.priority}</p>
                    <p>{tr('enrolled')}: {row.enrolled} / {row.maxEnrollments || '∞'} · {tr('gross')}: <bdi>{row.grossUsd} / {row.budgetUsd} USD</bdi></p>
                    <div className="referral-actions">
                        <button type="button" className="admin-btn admin-btn--secondary" disabled={busy} onClick={() => start(row)}>{tr('edit')}</button>
                        {can('audit') && <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setHistoryId(row.id)}>{tr('history')}</button>}
                    </div>
                </article>)}</div>}
            </div>
        </AdminCard>
        {form && <AdminCard title={tr(form.revision ? 'edit' : 'create')}>
            <form className="admin-form" onSubmit={inspect}>
                <fieldset disabled={busy}>
                {field('name', 'name', { required: true, maxLength: 100 })}
                {field('priority', 'priority', { type: 'number', min: 0, max: 1000000, required: true })}
                <label className="admin-field"><span className="admin-field__label">{tr('members')}</span><textarea className="admin-input" dir="ltr" value={form.inviterIds} onChange={event => update('inviterIds', event.target.value)} /></label>
                {field('startsAt', 'startsAt', { type: 'datetime-local', step: '0.001', required: true })}
                {field('endsAt', 'endsAt', { type: 'datetime-local', step: '0.001', required: true })}
                {field('rate', 'rate', { inputMode: 'decimal' })}
                {field('durationDays', 'duration', { type: 'number', min: 1, max: 3650 })}
                {field('maxEnrollments', 'cap', { type: 'number', min: 0, max: 1000000, required: true })}
                {field('budgetUsd', 'budget', { inputMode: 'decimal', required: true })}
                <label className="admin-field"><span className="admin-field__label">{tr('reason')}</span><textarea className="admin-input" value={form.reason} onChange={event => update('reason', event.target.value)} required minLength={3} maxLength={500} /></label>
                {error && <p role="alert">{error}</p>}
                <button className="admin-btn admin-btn--secondary" disabled={busy}>{tr('preview')}</button>{' '}
                <button className="admin-btn admin-btn--secondary" type="button" disabled={busy} onClick={() => { setForm(null); setPreview(null); }}>{tr('cancel')}</button>
                </fieldset>
            </form>
            {preview && <section aria-live="polite"><h3>{tr('impact')}</h3>
                <p>{tr('eligible')}: {preview.result.eligibleInviters} · {tr('existing')}: {preview.result.existingRelationships}</p>
                <p>{tr('enrolled')}: {preview.result.enrolled} · {tr('gross')}: <bdi>{preview.result.grossUsd} USD</bdi></p>
                <p>{tr('impactHint')}</p>
                {!!preview.result.conflicts.length && <p role="alert">{tr('conflicts')}: {preview.result.conflicts.map(item => item.name).join(', ')}</p>}
                <button type="button" className="admin-btn admin-btn--primary" disabled={busy || !!preview.result.conflicts.length} onClick={publish}>{tr('publish')}</button>
            </section>}
        </AdminCard>}
        {historyId && can('audit') && <AdminCard title={tr('history')}>
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setHistoryId('')}>{tr('cancel')}</button>
            {history.isLoading ? <LoadingState /> : history.error ? <ErrorState error={history.error} onRetry={history.refetch} /> : history.data?.map(event =>
                <article key={event.revision}><h3>{tr('revision')} {event.revision} · <bdi>{event.at}</bdi></h3><p><bdi>{event.actorId}</bdi> · {event.reason}</p>
                    <details><summary>{tr('changes')}</summary><pre dir="ltr">{JSON.stringify({ before: event.before, after: event.after }, null, 2)}</pre></details></article>)}
        </AdminCard>}
    </>;
}
