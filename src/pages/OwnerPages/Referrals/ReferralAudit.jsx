import React, { useState } from 'react';
import { useQuery } from 'react-query';
import { useLanguage } from '../../../context/LanguageContext';
import referralsAdmin from '../../../services/admin/referralsAdmin';
import { AdminCard, AdminTable, FilterBar } from '../_shared/AdminUI';
import { formatDate } from '../_shared/formatters';
import useAdminList from '../_shared/useAdminList';

const filters = { actorId: '', subject: '', action: '', reason: '', from: '', to: '' };
const snapshot = value => value == null ? '—' : <pre className="referral-snapshot" dir="ltr">{JSON.stringify(value, null, 2)}</pre>;

export default function ReferralAudit({ scope }) {
    const { t, language } = useLanguage();
    const tr = key => t(`adminReferrals.${key}`);
    const [key, setKey] = useState('');
    const [page, setPage] = useState(1);
    const [input, setInput] = useState('');
    const trace = useQuery(['referral-trace', scope, key, page], () => referralsAdmin.trace(key, page), {
        enabled: !!key, retry: false, cacheTime: 0,
    });
    const list = useAdminList(`referral-audit:${scope}`, params => referralsAdmin.audit({ ...params,
        from: params.from && `${params.from}T00:00:00Z`, to: params.to && `${params.to}T00:00:00Z`,
    }), { initialFilters: filters });
    const fields = Object.keys(filters).map(key => ({ key, label: tr(key), type: ['from', 'to'].includes(key) ? 'date' : 'text' }));
    const when = { key: 'at', header: tr('at'), render: row => formatDate(row.at, language) };
    const columns = [when, ...['actorId', 'subject', 'action', 'reason'].map(key => ({ key, header: tr(key), render: row => <bdi>{row[key] || '—'}</bdi> })),
        { key: 'change', header: tr('change'), render: row => <details><summary>{tr('details')}</summary>
            {tr('before')}{snapshot(row.before)}{tr('after')}{snapshot(row.after)}</details> }];
    const ledger = [when, ...['kind', 'mode', 'amount', 'referralId', 'lotId', 'reference'].map(key => ({ key, header: tr(key) }))];
    const commission = trace.data?.commission;
    return <>
        <AdminCard title={tr('trace')}>
            <form className="admin-filter-bar" onSubmit={event => {
                event.preventDefault();
                if (key === input && page === 1) trace.refetch();
                setPage(1); setKey(input);
            }}>
                <label className="admin-field"><span className="admin-field__label">{tr('lookupId')}</span>
                    <input className="admin-input" dir="ltr" required pattern="[a-fA-F0-9]{24}" value={input} onChange={event => { setInput(event.target.value.trim()); setKey(''); }} /></label>
                <button className="admin-btn admin-btn--primary" disabled={trace.isFetching}>{tr('find')}</button>
            </form>
            {key && <><p className="referral-disclaimer">{tr('traceHint')}</p>
                {commission && <p className="referral-note"><bdi>{commission.sourceId} → {commission.id} · {commission.base} USD × {commission.rateBps / 100}% = {commission.amount} USD</bdi></p>}
                {trace.data?.allocations.map(part => <p key={part.lotId} className="referral-note"><bdi>{part.lotId} · {part.status} · {part.amount} USD</bdi></p>)}
                <AdminTable columns={ledger} rows={trace.data?.data} rowKey="id" loading={trace.isLoading} error={trace.error} onRetry={trace.refetch} meta={trace.data?.meta} onPageChange={setPage} />
            </>}
        </AdminCard>
        <FilterBar fields={fields} values={list.filters} onChange={list.setFilter} onReset={list.resetFilters} />
        <AdminTable title={tr('audit')} columns={columns} rows={list.rows} loading={list.isLoading} error={list.error} onRetry={list.refetch} meta={list.meta} onPageChange={list.setPage} />
    </>;
}
