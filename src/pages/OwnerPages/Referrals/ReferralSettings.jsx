import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../../context/LanguageContext';
import referralSettingsAdmin from '../../../services/admin/referralSettingsAdmin';
import { apiErrorMessage, apiErrorStatus } from '../../../services/admin/adminApi';
import { AdminCard, ErrorState, LoadingState } from '../_shared/AdminUI';
import './ReferralSettings.scss';

const STAFF_PERMISSIONS = ['read', 'review', 'manage', 'settings', 'audit', 'export', 'campaigns', 'finance'];
const localDate = (value) => {
    if (!value) return '';
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 23);
};
const percentage = (bps) => String(bps / 100);
const rateToBps = (value) => {
    if (!/^(?:\d{1,3})(?:\.\d{1,2})?$/.test(value)) return null;
    const result = Math.round(Number(value) * 100);
    return result <= 10000 ? result : null;
};
const integer = (value, min, max) => /^\d+$/.test(String(value)) && Number(value) >= min && Number(value) <= max;
const toForm = (settings) => ({
    ...settings,
    rate: percentage(settings.rateBps),
    startsAt: localDate(settings.startsAt),
    endsAt: localDate(settings.endsAt),
    overrides: settings.overrides.map((group) => ({ ...group, rate: percentage(group.rateBps), ids: group.inviterIds.join('\n') })),
});

// Reuse an idempotency key only when the entire command is identical.
function useCommandId() {
    const previous = useRef(null);
    return (command) => {
        const signature = JSON.stringify(command);
        if (previous.current?.signature !== signature) previous.current = { signature, id: crypto.randomUUID() };
        return previous.current.id;
    };
}

export default function ReferralSettings({ owner, permissions = [] }) {
    const { t, language } = useLanguage();
    const tr = (key) => t(`adminReferralSettings.${key}`);
    const canSettings = owner || permissions.includes('settings');
    const canAudit = owner || permissions.includes('audit');
    const [form, setForm] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [saving, setSaving] = useState(false);
    const [stale, setStale] = useState(false);
    const [notice, setNotice] = useState('');
    const [reason, setReason] = useState('');
    const [history, setHistory] = useState(null);
    const [historyError, setHistoryError] = useState(null);
    const [staffId, setStaffId] = useState('');
    const [staff, setStaff] = useState(null);
    const [staffReason, setStaffReason] = useState('');
    const [staffError, setStaffError] = useState(null);
    const [staffBusy, setStaffBusy] = useState(false);
    const [staffStale, setStaffStale] = useState(false);
    const staffSequence = useRef(0);
    const settingsCommandId = useCommandId();
    const staffCommandId = useCommandId();

    const load = useCallback(async () => {
        setLoading(true); setError(null); setNotice('');
        try {
            const data = await referralSettingsAdmin.getSettings();
            setForm(toForm(data)); setStale(false); setReason('');
        } catch (err) { setError(err); setForm(null); }
        finally { setLoading(false); }
    }, []);
    const loadHistory = useCallback(async () => {
        setHistoryError(null); setHistory(null);
        try { setHistory(await referralSettingsAdmin.getHistory()); }
        catch (err) { setHistoryError(err); }
    }, []);
    useEffect(() => { if (canSettings) load(); }, [canSettings, load]);
    useEffect(() => { if (canSettings && canAudit) loadHistory(); }, [canSettings, canAudit, loadHistory]);
    useEffect(() => () => { staffSequence.current += 1; }, []);

    const update = (key, value) => { setForm((current) => ({ ...current, [key]: value })); setNotice(''); };
    const updateGroup = (index, key, value) => setForm((current) => ({ ...current, overrides: current.overrides.map((group, i) => i === index ? { ...group, [key]: value } : group) }));
    const publish = async (event) => {
        event.preventDefault();
        const rateBps = rateToBps(form.rate);
        const groups = form.overrides.map((group) => ({ name: group.name.trim(), inviterIds: group.ids.split(/[\s,]+/).filter(Boolean), rateBps: rateToBps(group.rate) }));
        const ids = groups.flatMap((group) => group.inviterIds);
        const validWindow = (!form.startsAt && !form.endsAt && !form.campaign.trim()) ||
            (form.campaign.trim() && form.startsAt && form.endsAt && new Date(form.startsAt).getTime() < new Date(form.endsAt).getTime());
        if (rateBps === null || !integer(form.durationDays, 1, 3650) || !integer(form.maxReferrals, 0, 1000000) || !validWindow || reason.trim().length < 3 || reason.trim().length > 500 || groups.length > 50 || groups.some((group) => !group.name || group.rateBps === null || !group.inviterIds.length || group.inviterIds.length > 100) || new Set(ids.map((id) => id.toLowerCase())).size !== ids.length) {
            setNotice(tr('validation')); return;
        }
        const command = { revision: form.revision, enabled: form.enabled, rateBps, durationDays: Number(form.durationDays), maxReferrals: Number(form.maxReferrals), campaign: form.campaign.trim(), startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null, endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null, overrides: groups, scope: form.scope, reason: reason.trim() };
        setSaving(true); setNotice('');
        try {
            const result = await referralSettingsAdmin.updateSettings({ ...command, requestId: settingsCommandId(command) });
            setForm((current) => ({ ...current, revision: result.revision })); setReason(''); setNotice(tr('saved'));
            if (canAudit) loadHistory();
        } catch (err) {
            if (apiErrorStatus(err) === 409) { setStale(true); setNotice(tr('stale')); }
            else setNotice(apiErrorMessage(err, tr('failed')));
        } finally { setSaving(false); }
    };
    const lookupStaff = async (event) => {
        event?.preventDefault();
        const id = staffId.trim();
        if (!id) return;
        const sequence = ++staffSequence.current;
        setStaffBusy(true); setStaff(null); setStaffError(null); setStaffStale(false);
        try {
            const result = await referralSettingsAdmin.getStaff(id);
            if (sequence === staffSequence.current) { setStaff({ ...result, id }); setStaffReason(''); }
        } catch (err) { if (sequence === staffSequence.current) setStaffError(apiErrorMessage(err, tr('failed'))); }
        finally { if (sequence === staffSequence.current) setStaffBusy(false); }
    };
    const saveStaff = async (event) => {
        event.preventDefault();
        if (staffReason.trim().length < 3 || staffReason.trim().length > 500) { setStaffError(tr('reasonValidation')); return; }
        const command = { permissions: staff.permissions, revision: staff.revision, reason: staffReason.trim() };
        setStaffBusy(true); setStaffError(null);
        try {
            const result = await referralSettingsAdmin.updateStaff(staff.id, { ...command, requestId: staffCommandId({ id: staff.id, ...command }) });
            setStaff({ ...result, id: staff.id }); setStaffReason(''); setStaffError(tr('staffSaved'));
        } catch (err) {
            if (apiErrorStatus(err) === 409) { setStaffStale(true); setStaffError(tr('stale')); }
            else setStaffError(apiErrorMessage(err, tr('failed')));
        } finally { setStaffBusy(false); }
    };
    const field = (label, key, props = {}) => <label className="admin-field"><span className="admin-field__label">{tr(label)}</span><input className="admin-input" value={form[key]} onChange={(e) => update(key, e.target.value)} {...props} /></label>;

    return <div className="referral-settings">
        {canSettings && <AdminCard title={tr('title')}>
            {loading ? <LoadingState /> : error ? <ErrorState error={error} onRetry={load} /> : form && <form className="admin-form referral-settings__body" onSubmit={publish}>
                <p>{tr('noCommission')}</p>
                <label className="admin-field admin-field--checkbox"><input type="checkbox" checked={form.enabled} onChange={(e) => update('enabled', e.target.checked)} />{tr('enabled')}</label>
                <div className="admin-form-grid">
                    {field('rate', 'rate', { type: 'number', min: 0, max: 100, step: 0.01, required: true })}
                    {field('duration', 'durationDays', { type: 'number', min: 1, max: 3650, step: 1, required: true })}
                    {field('cap', 'maxReferrals', { type: 'number', min: 0, max: 1000000, step: 1, required: true })}
                    {field('campaign', 'campaign', { maxLength: 100 })}
                    {field('startsAt', 'startsAt', { type: 'datetime-local', step: 0.001 })}
                    {field('endsAt', 'endsAt', { type: 'datetime-local', step: 0.001 })}
                </div>
                <p>{tr('windowHint')}</p><p>{tr('capHint')}</p>
                <fieldset className="referral-settings__fieldset"><legend>{tr('groups')}</legend><p>{tr('groupsHint')}</p>
                    {form.overrides.map((group, index) => <div className="referral-settings__group" key={index}>
                        <div className="admin-form-grid">
                            <label className="admin-field"><span className="admin-field__label">{tr('groupName')}</span><input className="admin-input" maxLength={80} value={group.name} onChange={(e) => updateGroup(index, 'name', e.target.value)} required /></label>
                            <label className="admin-field"><span className="admin-field__label">{tr('rate')}</span><input className="admin-input" type="number" min="0" max="100" step="0.01" value={group.rate} onChange={(e) => updateGroup(index, 'rate', e.target.value)} required /></label>
                        </div>
                        <label className="admin-field"><span className="admin-field__label">{tr('inviterIds')}</span><textarea className="admin-input admin-input--textarea" value={group.ids} onChange={(e) => updateGroup(index, 'ids', e.target.value)} required /></label>
                        <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => update('overrides', form.overrides.filter((_, i) => i !== index))}>{tr('remove')}</button>
                    </div>)}
                    <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" disabled={form.overrides.length >= 50} onClick={() => update('overrides', [...form.overrides, { name: '', ids: '', rate: '0' }])}>{tr('addGroup')}</button>
                </fieldset>
                <fieldset className="referral-settings__fieldset"><legend>{tr('scope')}</legend><p>{tr('scopeHint')}</p>
                    {['new', 'all'].map((scope) => <label className="admin-field admin-field--checkbox" key={scope}><input type="radio" name="referral-scope" value={scope} checked={form.scope === scope} onChange={() => update('scope', scope)} />{tr(scope === 'new' ? 'scopeNew' : 'scopeAll')}</label>)}
                </fieldset>
                <label className="admin-field"><span className="admin-field__label">{tr('reason')}</span><textarea className="admin-input admin-input--textarea" value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} maxLength={500} required /></label>
                {notice && <p role="status" className="referral-settings__notice">{notice}</p>}
                <div className="referral-settings__actions"><button className="admin-btn admin-btn--primary" disabled={saving || stale}>{tr('publish')}</button><button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={load}>{tr('reload')}</button></div>
            </form>}
        </AdminCard>}
        {canSettings && canAudit && <AdminCard title={tr('history')} actions={<button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={loadHistory}>{tr('reload')}</button>}>
            <div className="referral-settings__body">{historyError ? <ErrorState error={historyError} onRetry={loadHistory} /> : history === null ? <LoadingState /> : !history.length ? <p>{tr('noHistory')}</p> : history.map((entry, index) => <details className="referral-settings__event" key={`${entry.at}-${index}`}><summary>{entry.action} · {new Date(entry.at).toLocaleString(language === 'ar' ? 'ar' : 'en')} · {entry.actorId || '—'}</summary><p><strong>{tr('reason')}:</strong> {entry.reason}</p><div className="admin-form-grid">{['before', 'after'].map((side) => <div key={side}><strong>{tr(side)}</strong><pre>{JSON.stringify(entry[side], null, 2)}</pre></div>)}</div></details>)}</div>
        </AdminCard>}
        {owner && <AdminCard title={tr('staffTitle')}><div className="referral-settings__body">
            <p>{tr('staffHint')}</p><form className="referral-settings__lookup" onSubmit={lookupStaff}><label className="admin-field"><span className="admin-field__label">{tr('staffId')}</span><input className="admin-input" value={staffId} disabled={staffBusy} onChange={(e) => { setStaffId(e.target.value); setStaff(null); setStaffError(null); staffSequence.current += 1; }} required /></label><button className="admin-btn admin-btn--secondary" disabled={staffBusy}>{tr('lookup')}</button></form>
            {staff && <form className="admin-form" onSubmit={saveStaff}>
                <strong>{staff.id}</strong>
                <fieldset className="referral-settings__fieldset" disabled={staffBusy || staffStale}>
                    <legend>{tr('permissions')}</legend>
                    {STAFF_PERMISSIONS.map(permission =>
                        <label className="admin-field admin-field--checkbox" key={permission}>
                            <input type="checkbox" checked={staff.permissions.includes(permission)}
                                disabled={permission !== 'read' && !staff.permissions.includes('read')}
                                onChange={e => setStaff({ ...staff, permissions: e.target.checked
                                    ? [...staff.permissions, permission]
                                    : permission === 'read' ? [] : staff.permissions.filter(item => item !== permission) })} />
                            {tr(`permission_${permission}`)}
                        </label>)}
                </fieldset>
                <p>{tr('readRequired')}</p>
                <label className="admin-field"><span className="admin-field__label">{tr('reason')}</span>
                    <textarea className="admin-input admin-input--textarea" value={staffReason} onChange={e => setStaffReason(e.target.value)} minLength={3} maxLength={500} required />
                </label>
                <button className="admin-btn admin-btn--primary" disabled={staffBusy || staffStale}>{tr('saveStaff')}</button>
            </form>}
            {staffError && <p role="status" className="referral-settings__notice">{staffError}</p>}
        </div></AdminCard>}
    </div>;
}
