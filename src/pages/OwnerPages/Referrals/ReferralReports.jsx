import React, { useRef, useState } from 'react';
import { useQuery } from 'react-query';
import { useLanguage } from '../../../context/LanguageContext';
import referralsAdmin from '../../../services/admin/referralsAdmin';
import { cleanParams } from '../../../services/admin/adminApi';
import { AdminCard, AdminTable } from '../_shared/AdminUI';
import { formatDate } from '../_shared/formatters';

const MONEY = ['base', 'earned', 'net', 'pending', 'frozen', 'approved', 'reserved', 'paid', 'reversed', 'debt'];
const STATUSES = ['Pending', 'Active', 'Under Review', 'Suspended', 'Rejected', 'Expired', 'Cancelled'];

export function MoneyDetails({ money }) {
    const { t } = useLanguage();
    return <dl className="referral-summary">{MONEY.map(key => <div key={key}>
        <dt>{t(`adminReferrals.money.${key}`)}</dt><dd><bdi>{money[key] ?? '—'}</bdi></dd>
    </div>)}</dl>;
}

export function ReferralOverview({ overview }) {
    const { t } = useLanguage();
    return <AdminCard title={t('adminReferrals.overview')}><div className="referral-report-body">
        <p>{t('adminReferrals.overviewHint')}</p>
        <dl className="referral-summary">
            {['total', 'inviters'].map(key => <div key={key}><dt>{t(`adminReferrals.${key}`)}</dt><dd>{overview[key]}</dd></div>)}
            {STATUSES.map(status => <div key={status}><dt>{t(`adminReferrals.statuses.${status}`)}</dt><dd>{overview.counts[status]}</dd></div>)}
        </dl>
        <MoneyDetails money={overview.money} />
        <details><summary>{t('adminReferrals.trend')}</summary><dl className="referral-summary">{overview.trend.map(day => <div key={day.date}><dt><bdi>{day.date}</bdi></dt><dd>{day.count}</dd></div>)}</dl></details>
    </div></AdminCard>;
}

export default function ReferralReports({ filters, scope }) {
    const { t, language } = useLanguage();
    const [page, setPage] = useState(1);
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(false);
    const [notice, setNotice] = useState(false);
    const command = useRef(null);
    const query = useQuery(['admin:referrals:exports', scope, page], () => referralsAdmin.exports({ page, limit: 20 }), {
        retry: false, cacheTime: 0,
        refetchInterval: result => result?.data?.some(job => ['queued', 'running'].includes(job.status)) ? 5000 : false,
    });
    const submit = async event => {
        event.preventDefault();
        const trimmed = reason.trim();
        if (busy || trimmed.length < 3 || trimmed.length > 500) return;
        const params = cleanParams({ ...filters, from: filters.from ? `${filters.from}T00:00:00.000Z` : undefined, to: filters.to ? `${filters.to}T00:00:00.000Z` : undefined });
        const signature = JSON.stringify({ filters: params, reason: trimmed });
        if (command.current?.signature !== signature) command.current = { signature, requestId: crypto.randomUUID() };
        setBusy(true); setError(false); setNotice(false);
        try {
            await referralsAdmin.createExport({ filters: params, reason: trimmed, requestId: command.current.requestId });
            command.current = null; setReason(''); setNotice(true); setPage(1); query.refetch();
        } catch { setError(true); } finally { setBusy(false); }
    };
    const download = async id => {
        setError(false);
        try {
            const response = await referralsAdmin.downloadExport(id);
            const url = URL.createObjectURL(response.data);
            const link = document.createElement('a');
            link.href = url; link.download = `referrals-${id}.csv`; document.body.appendChild(link); link.click(); link.remove();
            URL.revokeObjectURL(url);
        } catch { setError(true); }
    };
    const columns = [
        { key: 'createdAt', header: t('adminReferrals.reportCreatedAt'), render: row => formatDate(row.createdAt, language) },
        { key: 'reason', header: t('adminReferrals.reason') },
        { key: 'status', header: t('adminReferrals.reportStatus'), render: row => t(`adminReferrals.reportStatuses.${row.status}`) },
        { key: 'expiresAt', header: t('adminReferrals.reportExpiresAt'), render: row => formatDate(row.expiresAt, language) },
        { key: 'rows', header: t('adminReferrals.reportRows'), render: row => row.rows ?? '—' },
        { key: 'download', header: t('adminReferrals.actionsLabel'), render: row => row.status === 'ready' && <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => download(row.id)}>{t('adminReferrals.download')}</button> },
    ];
    return <AdminCard title={t('adminReferrals.reports')}><div className="referral-report-body">
        <p>{t('adminReferrals.reportHint')}</p>
        <form className="admin-form" onSubmit={submit}>
            <label className="admin-field"><span className="admin-field__label">{t('adminReferrals.reportReason')}</span><textarea className="admin-input" value={reason} onChange={event => setReason(event.target.value)} maxLength={500} required /></label>
            <div className="referral-actions"><button className="admin-btn admin-btn--primary" disabled={busy || reason.trim().length < 3} type="submit">{busy ? t('adminReferrals.saving') : t('adminReferrals.createReport')}</button><button className="admin-btn admin-btn--secondary" type="button" onClick={() => query.refetch()}>{t('adminReferrals.reload')}</button></div>
        </form>
        {notice && <p role="status">{t('adminReferrals.reportCreated')}</p>}{error && <p role="alert">{t('adminReferrals.reportError')}</p>}
        <AdminTable columns={columns} rows={query.data?.data || []} rowKey="id" loading={query.isLoading} error={query.error} onRetry={query.refetch} emptyMessage={t('adminReferrals.reportEmpty')} meta={query.data?.meta} onPageChange={setPage} />
    </div></AdminCard>;
}
