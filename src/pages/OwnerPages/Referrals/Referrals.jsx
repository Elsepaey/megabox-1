import React, { useRef, useState } from 'react';
import { useQuery } from 'react-query';
import { Link } from 'react-router-dom';
import { FaUserFriends } from 'react-icons/fa';
import { useLanguage } from '../../../context/LanguageContext';
import referralsAdmin from '../../../services/admin/referralsAdmin';
import { apiErrorStatus } from '../../../services/admin/adminApi';
import { AdminPage, AdminTable, AdminModal, AdminTabs, FilterBar, LoadingState, ErrorState, EmptyState, StatusBadge } from '../_shared/AdminUI';
import useAdminList from '../_shared/useAdminList';
import useStaffRole from '../_shared/useStaffRole';
import ReferralAudit from './ReferralAudit';
import ReferralCampaigns from './ReferralCampaigns';
import ReferralCases from './ReferralCases';
import ReferralCorrections from './ReferralCorrections';
import { formatDate } from '../_shared/formatters';
import ReferralSettings from './ReferralSettings';
import ReferralReports, { MoneyDetails, ReferralOverview } from './ReferralReports';
import { CommissionHistory, ReconciliationSummary, ReferralAlerts, RiskSettings } from './ReferralFinance';
import './Referrals.scss';

const STATUSES = ['Pending', 'Active', 'Under Review', 'Suspended', 'Rejected', 'Cancelled', 'Expired'];
const INITIAL_FILTERS = { q: '', status: '', dateField: 'referredAt', source: '', campaign: '', from: '', to: '', sort: 'newest' };

function availableActions(row, can) {
    const actions = [];
    if (can('review')) {
        if (['Pending', 'Under Review'].includes(row.status) && row.eligible) actions.push('approve');
        if (['Pending', 'Active'].includes(row.status)) actions.push('review');
        if (['Pending', 'Under Review'].includes(row.status)) actions.push('reject');
        if (['Expired', 'Cancelled', 'Suspended'].includes(row.status) && row.reviewOpen) actions.push('closeReview', 'reject');
    }
    if (can('manage')) {
        if (row.status === 'Active') actions.push('suspend');
        if (row.status === 'Suspended' && !row.reviewOpen) actions.push('resume');
        if (['Pending', 'Active', 'Suspended', 'Under Review'].includes(row.status)) actions.push('cancel');
        if (['Active', 'Suspended', 'Under Review'].includes(row.status) && row.approvedAt) actions.push('changeExpiry');
    }
    return actions;
}

function ReferralDetails({ row, can, onClose, onAction }) {
    const { t, language } = useLanguage();
    const query = useQuery(['admin:referrals:history', row?.id], () => referralsAdmin.history(row.id), {
        enabled: can('audit'), retry: false, refetchOnWindowFocus: false, cacheTime: 0,
    });
    const actions = availableActions(row, can);
    const snapshot = (value) => <div>
        <p>{t(`adminReferrals.statuses.${value.status}`)}</p>
        {value.rateBps != null && <p>{t('adminReferrals.rate')}: {value.rateBps / 100}%</p>}
        {value.expiresAt && <p>{t('adminReferrals.expiresAt')}: {formatDate(value.expiresAt, language)}</p>}
        {value.reviewOpen && <p>{t('adminReferrals.reviewOpen')}</p>}
    </div>;
    return <AdminModal open title={t('adminReferrals.details')} onClose={onClose} size="lg">
        <dl className="referral-summary">
            {['inviter', 'invitee'].map(key => <div key={key}>
                <dt>{t(`adminReferrals.${key}`)}</dt>
                <dd><Link to={`/Owner/Users/${encodeURIComponent(row[key].id)}`}>{row[key].username || '—'} <bdi>{row[key].id}</bdi></Link></dd>
            </div>)}
            {['registeredAt', 'referredAt', 'approvedAt', 'expiresAt'].map(key => <div key={key}>
                <dt>{t(`adminReferrals.${key}`)}</dt>
                <dd>{formatDate(row[key], language)}</dd>
            </div>)}
            <div><dt>{t('adminReferrals.source')}</dt><dd>{t(`adminReferrals.sources.${row.source}`)}</dd></div>
            <div><dt>{t('adminReferrals.campaign')}</dt><dd>{row.campaign || '—'}</dd></div>
        </dl>
        {can('audit') && row.referralLink && <p>{t('adminReferrals.referralLink')}: <bdi>{row.referralLink}</bdi></p>}
        {can('audit') && row.money && <MoneyDetails money={row.money} />}
        <div className="referral-actions">{actions.map(action =>
            <button key={action} type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => onAction(action)}>
                {t(`adminReferrals.actions.${action}`)}
            </button>)}</div>
        {can('audit') && <section className="referral-audit">
            <h3>{t('adminReferrals.history')}</h3>
            {query.isLoading ? <LoadingState /> : query.error ? <ErrorState error={query.error} onRetry={query.refetch} /> : !query.data?.length ? <EmptyState message={t('adminReferrals.noHistory')} /> :
            <div className="referral-history">{query.data.map((event, index) => <article className="referral-history__event" key={`${event.at}-${index}`}>
                <h4>{t(`adminReferrals.actions.${event.action}`)}</h4>
                <p>{formatDate(event.at, language)} · {t('adminReferrals.actor')}: {event.actorId || '—'}</p>
                <p>{t('adminReferrals.reason')}: {event.reason || '—'}</p>
                <div className="referral-history__snapshots">
                    <div><strong>{t('adminReferrals.before')}</strong>{snapshot(event.before)}</div>
                    <div><strong>{t('adminReferrals.after')}</strong>{snapshot(event.after)}</div>
                </div>
            </article>)}</div>}
        </section>}
        {can('audit') && <CommissionHistory id={row.id} />}
    </AdminModal>;
}

function ActionDialog({ selection, onClose, onSuccess, onConflict }) {
    const { t } = useLanguage();
    const [reason, setReason] = useState('');
    const [expiry, setExpiry] = useState('');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const command = useRef(null);
    const trimmed = reason.trim();
    const expiryTime = new Date(expiry).getTime();
    const valid = trimmed.length >= 3 && trimmed.length <= 500 && (selection.action !== 'changeExpiry' || (expiry && expiryTime > Date.now()));
    const submit = async (event) => {
        event.preventDefault();
        if (!valid || pending) return;
        const body = { revision: selection.row.revision, reason: trimmed, action: selection.action, ...(selection.action === 'changeExpiry' ? { expiresAt: new Date(expiryTime).toISOString() } : {}) };
        const signature = JSON.stringify(body);
        if (command.current?.signature !== signature) command.current = { signature, requestId: crypto.randomUUID() };
        setPending(true);
        setError('');
        try {
            await referralsAdmin.action(selection.row.id, { ...body, requestId: command.current.requestId });
            onSuccess();
        } catch (err) {
            if (apiErrorStatus(err) === 409) onConflict();
            else setError(t('adminReferrals.actionFailed'));
        } finally { setPending(false); }
    };
    return <AdminModal open title={t(`adminReferrals.actions.${selection.action}`)} onClose={pending ? undefined : onClose}>
        <form className="admin-form" onSubmit={submit}>
            <p><bdi>{selection.row.inviter.username || selection.row.inviter.id}</bdi> → <bdi>{selection.row.invitee.username || selection.row.invitee.id}</bdi></p>
            <p>{t('adminReferrals.actionHint')}</p>
            {['reject', 'review', 'closeReview'].includes(selection.action) &&
                <p>{t(`adminReferralFinance.${selection.action}Effect`)}</p>}
            {selection.action === 'changeExpiry' && <label className="admin-field"><span className="admin-field__label">{t('adminReferrals.newExpiry')}</span><input className="admin-input" type="datetime-local" value={expiry} onChange={(e) => setExpiry(e.target.value)} required /></label>}
            <label className="admin-field"><span className="admin-field__label">{t('adminReferrals.reasonHint')}</span><textarea className="admin-input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} required /></label>
            {error && <p role="alert">{error}</p>}
            <div className="referral-actions"><button className="admin-btn admin-btn--secondary" type="button" onClick={onClose} disabled={pending}>{t('adminReferrals.dismiss')}</button><button className="admin-btn admin-btn--primary" type="submit" disabled={!valid || pending}>{pending ? t('adminReferrals.saving') : t('adminReferrals.confirm')}</button></div>
        </form>
    </AdminModal>;
}

function ReferralList({ can, inviteeId, scope }) {
    const { t, language } = useLanguage();
    const [selection, setSelection] = useState(null);
    const [details, setDetails] = useState(null);
    const [conflict, setConflict] = useState(false);
    const fetchList = (params) => referralsAdmin.list({ ...params, from: params.from ? `${params.from}T00:00:00.000Z` : undefined, to: params.to ? `${params.to}T00:00:00.000Z` : undefined });
    const list = useAdminList(`admin:referrals:${scope}`, fetchList, {
        initialFilters: { ...INITIAL_FILTERS, q: inviteeId }, defaultFilters: INITIAL_FILTERS, limit: 20,
    });
    const fields = [
        { key: 'q', label: t('adminReferrals.search'), type: 'text' },
        { key: 'status', label: t('adminReferrals.status'), type: 'select', options: STATUSES.map((value) => ({ value, label: t(`adminReferrals.statuses.${value}`) })) },
        { key: 'dateField', label: t('adminReferrals.dateField'), type: 'select', required: true, options: ['referredAt', 'registeredAt', 'approvedAt', 'expiresAt'].map(value => ({ value, label: t(`adminReferrals.${value}`) })) },
        { key: 'source', label: t('adminReferrals.source'), type: 'select', options: ['invite', 'legacy'].map(value => ({ value, label: t(`adminReferrals.sources.${value}`) })) },
        { key: 'campaign', label: t('adminReferrals.campaign'), type: 'text' },
        { key: 'from', label: t('adminReferrals.from'), type: 'date' },
        { key: 'to', label: t('adminReferrals.to'), type: 'date' },
        { key: 'sort', label: t('adminReferrals.sort'), type: 'select', required: true, options: ['newest', 'oldest'].map((value) => ({ value, label: t(`adminReferrals.${value}`) })) },
    ];
    const person = (value) => <Link className="referral-person" to={`/Owner/Users/${encodeURIComponent(value.id)}`}><strong>{value.username || '—'}</strong><small>{value.id}</small></Link>;
    const columns = [
        { key: 'inviter', header: t('adminReferrals.inviter'), render: (row) => person(row.inviter) },
        { key: 'invitee', header: t('adminReferrals.invitee'), render: (row) => person(row.invitee) },
        { key: 'status', header: t('adminReferrals.status'), render: (row) => <><StatusBadge tone={row.status === 'Active' ? 'success' : row.status === 'Pending' || row.status === 'Under Review' ? 'warning' : 'neutral'}>{t(`adminReferrals.statuses.${row.status}`)}</StatusBadge>{row.reviewOpen && <small className="referral-note">{t('adminReferrals.reviewOpen')}</small>}</> },
        { key: 'actions', header: t('adminReferrals.actionsLabel'), render: row =>
            <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => setDetails(row)}>
                {t('adminReferrals.details')}
            </button> },
        { key: 'rateBps', header: t('adminReferrals.rate'), render: row => row.rateBps == null ? '—' : `${row.rateBps / 100}%` },
        { key: 'source', header: t('adminReferrals.source'), render: row => t(`adminReferrals.sources.${row.source}`) },
        { key: 'campaign', header: t('adminReferrals.campaign'), render: row => row.campaign || '—' },
        ...['registeredAt', 'referredAt', 'approvedAt', 'expiresAt'].map(key => ({ key, header: t(`adminReferrals.${key}`), render: row => formatDate(row[key], language) })),
        { key: 'eligible', header: t('adminReferrals.eligibility'), render: row => t(row.eligible ? 'adminReferrals.eligible' : 'adminReferrals.ineligible') },
        ...(can('audit') ? [
            { key: 'base', header: t('adminReferrals.money.base'), render: row => <bdi>{row.money?.base ?? '—'}</bdi> },
            { key: 'earned', header: t('adminReferrals.money.earned'), render: row => <bdi>{row.money?.earned ?? '—'}</bdi> },
            { key: 'net', header: t('adminReferrals.money.net'), render: row => <bdi>{row.money?.net ?? '—'}</bdi> },
        ] : []),
    ];
    return <>
        <FilterBar fields={fields} values={list.filters} onChange={list.setFilter} onReset={list.resetFilters} />
        {conflict && <div className="referral-conflict" role="alert">{t('adminReferrals.conflict')} <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => { setConflict(false); list.refetch(); }}>{t('adminReferrals.reload')}</button></div>}
        {can('audit') && !list.error && list.data?.overview && <ReferralOverview overview={list.data.overview} />}
        <AdminTable columns={columns} rows={list.rows} rowKey="id" loading={list.isLoading} error={list.error} onRetry={list.refetch} emptyMessage={t('adminReferrals.empty')} meta={list.meta} onPageChange={list.setPage} />
        {can('audit') && can('export') && <ReferralReports scope={scope} filters={list.filters} />}
        {selection && <ActionDialog selection={selection} onClose={() => setSelection(null)} onSuccess={() => { setSelection(null); setConflict(false); list.refetch(); }} onConflict={() => { setSelection(null); setConflict(true); list.refetch(); }} />}
        {details && <ReferralDetails row={details} can={can} onClose={() => setDetails(null)}
            onAction={action => { setSelection({ row: details, action }); setDetails(null); }} />}
    </>;
}

export default function Referrals() {
    const { t } = useLanguage();
    const [tab, setTab] = useState('list');
    const [inviteeId, setInviteeId] = useState('');
    const { userId } = useStaffRole();
    const access = useQuery(['admin:referrals:access', userId], referralsAdmin.access, { retry: false, cacheTime: 0, staleTime: 0 });
    const owner = !!access.data?.owner;
    const permissions = access.data?.permissions || [];
    const scope = `${userId}:${owner}:${permissions.join(',')}`;
    const can = (permission) => owner || permissions.includes(permission);
    const tabs = [{ key: 'list', label: t('adminReferrals.list') }];
    if (can('review')) tabs.push({ key: 'alerts', label: t('adminReferralFinance.alerts') },
        { key: 'cases', label: t('adminReferralCases.title') });
    if (can('campaigns')) tabs.push({ key: 'campaigns', label: t('adminReferralCampaigns.title') });
    if (can('finance')) tabs.push({ key: 'corrections', label: t('adminReferralCorrections.title') });
    if (can('audit')) tabs.push({ key: 'audit', label: t('adminReferrals.audit') },
        { key: 'reconciliation', label: t('adminReferralFinance.reconciliation') });
    if (can('settings')) tabs.push({ key: 'settings', label: t('adminReferrals.settings') },
        { key: 'risk', label: t('adminReferralFinance.riskTitle') });
    return <AdminPage icon={FaUserFriends} title={t('adminReferrals.title')} subtitle={t('adminReferrals.subtitle')}>
        {access.isLoading ? <LoadingState /> : access.error ? <ErrorState error={access.error} onRetry={access.refetch} /> : !can('read') ? <EmptyState message={t('adminReferrals.noAccess')} /> : <>
            <p className="referral-disclaimer">{t('adminReferrals.disclaimer')}</p>
            {tabs.length > 1 && <AdminTabs tabs={tabs} active={tab} onChange={key => { setInviteeId(''); setTab(key); }} />}
            {tab === 'list' && <ReferralList key={scope} scope={scope} can={can} inviteeId={inviteeId} />}
            {tab === 'audit' && can('audit') && <ReferralAudit key={scope} scope={scope} />}
            {tab === 'alerts' && can('review') && <ReferralAlerts onInspect={id => { setInviteeId(id); setTab('list'); }} />}
            {tab === 'cases' && can('review') && <ReferralCases key={scope} scope={scope} can={can} onInspect={id => { setInviteeId(id); setTab('list'); }} />}
            {tab === 'campaigns' && can('campaigns') && <ReferralCampaigns key={scope} scope={scope} can={can} />}
            {tab === 'corrections' && can('finance') && <ReferralCorrections key={scope} scope={scope} can={can} />}
            {tab === 'reconciliation' && can('audit') && <ReconciliationSummary key={scope} can={can} />}
            {tab === 'settings' && can('settings') && <ReferralSettings owner={owner} permissions={permissions} />}
            {tab === 'risk' && can('settings') && <RiskSettings />}
        </>}
    </AdminPage>;
}
