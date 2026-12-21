import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from 'react-query';
import { useLanguage } from '../../../context/LanguageContext';
import referralFinanceAdmin from '../../../services/admin/referralFinanceAdmin';
import referralCorrectionsAdmin from '../../../services/admin/referralCorrectionsAdmin';
import { apiErrorMessage, apiErrorStatus } from '../../../services/admin/adminApi';
import { AdminCard, AdminTable, EmptyState, ErrorState, LoadingState } from '../_shared/AdminUI';
import { formatDate, formatNumber } from '../_shared/formatters';
import './ReferralFinance.scss';

const queryOptions = { retry: false, refetchOnWindowFocus: false, cacheTime: 0 };
const signals = new Set(['CROSS_ACCOUNT_BURST', 'REUSED_DEVICE', 'ACCOUNT_SIMILARITY', 'REPEATED_INVITE_NETWORK', 'SIGNUP_DEVICE_REUSE', 'HIGH_VOLUME_SIGNUP_IP']);
const validInteger = (value, min, max) => /^\d+$/.test(String(value)) && Number(value) >= min && Number(value) <= max;

export function ReferralAlerts({ onInspect }) {
    const { t, language } = useLanguage();
    const tr = (key) => t(`adminReferralFinance.${key}`);
    const query = useQuery('admin:referrals:alerts', referralFinanceAdmin.alerts, queryOptions);
    const columns = [
        { key: 'at', header: tr('date'), render: (row) => formatDate(row.at, language) },
        { key: 'inviterId', header: tr('inviter') },
        { key: 'inviteeId', header: tr('invitee') },
        { key: 'signals', header: tr('signals'), render: (row) => row.signals.map((signal, index) => <span className="referral-finance__signal" key={`${signal}-${index}`}>{tr(signals.has(signal) ? `signal.${signal}` : 'signal.unknown')}</span>) },
        { key: 'reviewOpen', header: tr('review'), render: (row) => tr(row.reviewOpen ? 'reviewOpen' : 'reviewClosed') },
        { key: 'inspect', header: tr('action'), render: (row) => <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => onInspect(row.inviteeId)} aria-label={`${tr('inspect')} ${row.inviteeId}`}>{tr('inspect')}</button> },
    ];
    return <AdminCard title={tr('alerts')}><div className="referral-finance__body"><p>{tr('alertsHint')}</p><AdminTable columns={columns} rows={query.data || []} rowKey="id" loading={query.isLoading} error={query.error} onRetry={query.refetch} emptyMessage={tr('noAlerts')} /></div></AdminCard>;
}

export function RiskSettings() {
    const { t } = useLanguage();
    const tr = (key) => t(`adminReferralFinance.${key}`);
    const [form, setForm] = useState(null);
    const [reason, setReason] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState('');
    const [stale, setStale] = useState(false);
    const [saving, setSaving] = useState(false);
    const request = useRef(null);
    const load = async () => {
        setLoading(true); setError(null); setNotice('');
        try { setForm(await referralFinanceAdmin.risk()); setStale(false); setReason(''); }
        catch (err) { setError(err); setForm(null); }
        finally { setLoading(false); }
    };
    useEffect(() => { load(); }, []);
    const update = (key, value) => { setForm((current) => ({ ...current, [key]: value })); setNotice(''); };
    const submit = async (event) => {
        event.preventDefault();
        if (!validInteger(form.minViews, 2, 10000) || !validInteger(form.minAccounts, 2, 100) || !validInteger(form.windowHours, 1, 24) || reason.trim().length < 3 || reason.trim().length > 500) { setNotice(tr('validation')); return; }
        const command = { revision: form.revision, mode: form.mode, minViews: Number(form.minViews), minAccounts: Number(form.minAccounts), windowHours: Number(form.windowHours), reason: reason.trim() };
        const signature = JSON.stringify(command);
        if (request.current?.signature !== signature) request.current = { signature, id: crypto.randomUUID() };
        setSaving(true); setNotice('');
        try {
            const result = await referralFinanceAdmin.updateRisk({ ...command, requestId: request.current.id });
            setForm((current) => ({ ...current, revision: result.revision })); setReason(''); setNotice(tr('saved'));
        } catch (err) {
            if (apiErrorStatus(err) === 409) { setStale(true); setNotice(tr('stale')); }
            else setNotice(apiErrorMessage(err, tr('failed')));
        } finally { setSaving(false); }
    };
    const field = (key, min, max) => <label className="admin-field"><span className="admin-field__label">{tr(key)}</span><input className="admin-input" type="number" min={min} max={max} step="1" required value={form[key]} onChange={(event) => update(key, event.target.value)} /></label>;
    return <AdminCard title={tr('riskTitle')}><div className="referral-finance__body">
        {loading ? <LoadingState /> : error ? <ErrorState error={error} onRetry={load} /> : form && <form className="admin-form" onSubmit={submit}>
            <p>{tr('riskScope')}</p>
            <label className="admin-field"><span className="admin-field__label">{tr('mode')}</span><select className="admin-input" value={form.mode} onChange={(event) => update('mode', event.target.value)}><option value="monitor">{tr('monitor')}</option><option value="enforce">{tr('enforce')}</option></select></label>
            <p className="referral-finance__warning">{tr(form.mode === 'enforce' ? 'enforceWarning' : 'monitorWarning')}</p>
            <div className="admin-form-grid">{field('minViews', 2, 10000)}{field('minAccounts', 2, 100)}{field('windowHours', 1, 24)}</div>
            <label className="admin-field"><span className="admin-field__label">{tr('reason')}</span><textarea className="admin-input admin-input--textarea" value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={500} required /></label>
            {notice && <p role="status">{notice}</p>}
            <div className="referral-finance__actions"><button className="admin-btn admin-btn--primary" disabled={saving || stale}>{tr('publish')}</button><button type="button" className="admin-btn admin-btn--secondary" disabled={saving} onClick={load}>{tr('reload')}</button></div>
        </form>}
    </div></AdminCard>;
}

export function CommissionHistory({ id }) {
    const { t, language } = useLanguage();
    const tr = (key) => t(`adminReferralFinance.${key}`);
    const [page, setPage] = useState(1);
    useEffect(() => { setPage(1); }, [id]);
    const query = useQuery(['admin:referrals:commissions', id, page], () => referralFinanceAdmin.commissions(id, page), { ...queryOptions, enabled: Boolean(id) });
    const columns = [
        { key: 'earnedAt', header: tr('earnedAt'), render: (row) => formatDate(row.earnedAt, language) },
        { key: 'maturesAt', header: tr('maturesAt'), render: (row) => formatDate(row.maturesAt, language) },
        { key: 'sourceType', header: tr('source'), render: () => tr('view') },
        { key: 'sourceId', header: tr('sourceId') },
        { key: 'mode', header: tr('mode'), render: (row) => tr(row.mode === 'live' ? 'live' : 'preview') },
        { key: 'rateBps', header: tr('rate'), render: (row) => `${row.rateBps / 100}%` },
        { key: 'base', header: tr('base'), render: row => <span dir="ltr">{row.base} USD</span> },
        { key: 'paid', header: tr('paid'), render: row => <span dir="ltr">{row.paid} USD</span> },
        { key: 'reserved', header: tr('reserved'), render: row => <span dir="ltr">{row.reserved} USD</span> },
        { key: 'amount', header: tr('amount'), render: (row) => <span dir="ltr">{row.amount} USD</span> },
        { key: 'reversed', header: tr('reversed'), render: (row) => <span dir="ltr">{row.reversed} USD</span> },
        { key: 'status', header: tr('status'), render: (row) => tr(`statusLabels.${row.status}`) },
    ];
    return <AdminCard title={tr('commissions')}><div className="referral-finance__body"><p>{tr('commissionScope')}</p>{!id ? <EmptyState message={tr('noCommissions')} /> : <AdminTable columns={columns} rows={query.data?.data || []} rowKey="id" loading={query.isLoading} error={query.error} onRetry={query.refetch} emptyMessage={tr('noCommissions')} meta={query.data?.meta} onPageChange={setPage} />}</div></AdminCard>;
}

function Operations() {
    const { t, language } = useLanguage();
    const tr = key => t(`adminReferralFinance.operations.${key}`);
    const { data, error, isLoading, refetch } = useQuery('admin:referrals:operations', referralFinanceAdmin.operations,
        { ...queryOptions, refetchInterval: 60000 });
    const display = (key, value) => {
        if (key === 'oldest') return value ? formatDate(value, language) : '—';
        if (key === 'accrual') return tr(value);
        if (typeof value === 'boolean') return tr(value ? 'yes' : 'no');
        return formatNumber(value, language);
    };
    return <section>
        <h3>{tr('title')}</h3>
        {isLoading ? <LoadingState /> : error ? <ErrorState error={error} onRetry={refetch} /> : <>
            {(data.blocked > 0 || data.paused) && <p role="alert">{tr('warning')}</p>}
            <dl className="referral-finance__summary">{Object.entries(data).map(([key, value]) =>
                <div key={key}><dt>{tr(key)}</dt><dd>{display(key, value)}</dd></div>)}</dl>
        </>}
    </section>;
}

export function ReconciliationSummary({ can = () => false }) {
    const { t, language } = useLanguage();
    const tr = (key) => t(`adminReferralFinance.${key}`);
    const query = useQuery('admin:referrals:reconciliation', referralFinanceAdmin.reconciliation, queryOptions);
    const [exporting, setExporting] = useState(false);
    const [exportError, setExportError] = useState(null);
    const download = async () => {
        setExporting(true); setExportError(null);
        try {
            const blob = await referralCorrectionsAdmin.history();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url; link.download = 'referral-reconciliation-history.csv'; link.click();
            URL.revokeObjectURL(url);
        } catch (error) { setExportError(error); }
        finally { setExporting(false); }
    };
    return <AdminCard title={tr('reconciliation')}><div className="referral-finance__body">
        <p>{tr('reconciliationHint')}</p>
        <Operations />
        {query.isLoading ? <LoadingState /> : query.error ? <ErrorState error={query.error} onRetry={query.refetch} /> : !query.data?.checkedAt ? <EmptyState message={tr('noReconciliation')} /> : <dl className="referral-finance__summary"><div><dt>{tr('checkedAt')}</dt><dd>{formatDate(query.data.checkedAt, language)}</dd></div><div><dt>{tr('checked')}</dt><dd>{formatNumber(query.data.checked, language)}</dd></div><div><dt>{tr('discrepancies')}</dt><dd>{formatNumber(query.data.discrepancies, language)}</dd></div></dl>}
        {can('read') && can('audit') && can('export') && <><button type="button" className="admin-btn admin-btn--secondary" disabled={exporting} onClick={download}>{t(`adminReferralCorrections.${exporting ? 'exporting' : 'exportHistory'}`)}</button>{exportError && <p role="alert">{apiErrorMessage(exportError)}</p>}</>}
    </div></AdminCard>;
}
