import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from 'react-query';
import { HiOutlineFlag, HiOutlineBanknotes, HiOutlineChatBubbleLeftRight } from 'react-icons/hi2';
import { useLanguage } from '../../../context/LanguageContext';
import analyticsAdmin from '../../../services/admin/analyticsAdmin';
import useStaffQueues from '../../../components/AdminShell/useStaffQueues';
import {
    AdminCard,
    AdminPage,
    ErrorState,
    LoadingState,
    StatTile,
} from '../_shared/AdminUI';
import {
    formatDay,
    formatMb,
    formatNumber,
    todayIso,
} from '../_shared/formatters';
import './Overview.scss';

const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;
const MAX_RANGE_DAYS = 90;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function defaultRange() {
    return {
        from: todayIso(-29),
        to: todayIso(1),
        fileId: '',
        ownerId: '',
    };
}

function validateRange(form, t) {
    if (!form.from || !form.to) return t('staffAnalytics.invalidRangeRequired');
    const fromMs = Date.parse(`${form.from}T00:00:00Z`);
    const toMs = Date.parse(`${form.to}T00:00:00Z`);
    if (Number.isNaN(fromMs) || Number.isNaN(toMs) || toMs <= fromMs) {
        return t('staffAnalytics.invalidRangeOrder');
    }
    if ((toMs - fromMs) / MS_PER_DAY > MAX_RANGE_DAYS) {
        return t('staffAnalytics.invalidRangeMax');
    }
    const trimmedFileId = form.fileId.trim();
    if (trimmedFileId && !OBJECT_ID_RE.test(trimmedFileId)) {
        return `${t('staffAnalytics.fileId')}: ${t('staffAnalytics.invalidObjectId')}`;
    }
    const trimmedOwnerId = form.ownerId.trim();
    if (trimmedOwnerId && !OBJECT_ID_RE.test(trimmedOwnerId)) {
        return `${t('staffAnalytics.ownerId')}: ${t('staffAnalytics.invalidObjectId')}`;
    }
    return null;
}

export default function Analasys() {
    const { t, language } = useLanguage();
    const [form, setForm] = useState(defaultRange);
    const [applied, setApplied] = useState(defaultRange);
    const [formError, setFormError] = useState(null);
    const queues = useStaffQueues();

    const userStatsQuery = useQuery(
        ['staff:analytics:userStats'],
        analyticsAdmin.getUserStats,
        { retry: false, refetchOnWindowFocus: false },
    );

    const storageStatsQuery = useQuery(
        ['staff:analytics:storageStats'],
        analyticsAdmin.getStorageStats,
        { retry: false, refetchOnWindowFocus: false },
    );

    const summaryParams = useMemo(
        () => ({
            from: applied.from,
            to: applied.to,
            fileId: applied.fileId.trim(),
            ownerId: applied.ownerId.trim(),
        }),
        [applied],
    );

    const summaryQuery = useQuery(
        ['staff:analytics:summary', summaryParams],
        () => analyticsAdmin.getSummary(summaryParams),
        { retry: false, refetchOnWindowFocus: false, keepPreviousData: true },
    );

    const userStats = userStatsQuery.data?.data;
    const storageStats = storageStatsQuery.data?.stats;
    const summary = summaryQuery.data;

    const handleSubmit = (event) => {
        event.preventDefault();
        const error = validateRange(form, t);
        setFormError(error);
        if (!error) {
            setApplied({ ...form });
        }
    };

    const handleReset = () => {
        const next = defaultRange();
        setForm(next);
        setApplied(next);
        setFormError(null);
    };

    const rangeHint = summary?.from && summary?.to
        ? t('staffAnalytics.resolvedRange', {
              from: formatDay(summary.from, language),
              to: formatDay(summary.to, language),
          })
        : undefined;

    const queueItems = [
        { key: 'reports', to: '/Owner/Reports', icon: HiOutlineFlag, tone: 'danger', label: t('staffOverview.pendingReports'), count: queues.reports },
        { key: 'withdrawals', to: '/Owner/Withdrawals', icon: HiOutlineBanknotes, tone: 'warning', label: t('staffOverview.pendingWithdrawals'), count: queues.withdrawals },
        { key: 'complaints', to: '/Owner/Complaints', icon: HiOutlineChatBubbleLeftRight, tone: 'info', label: t('staffOverview.pendingComplaints'), count: queues.complaints },
    ];

    return (
        <AdminPage title={t('staffOverview.title')} subtitle={t('staffOverview.subtitle')}>
            {userStatsQuery.error ? (
                <AdminCard><ErrorState error={userStatsQuery.error} onRetry={userStatsQuery.refetch} /></AdminCard>
            ) : (
                <div className="overview-kpis">
                    <div className="overview-kpi">
                        <span className="overview-kpi__label">{t('staffAnalytics.totalUsers')}</span>
                        <span className="overview-kpi__value">{userStatsQuery.isLoading ? '—' : formatNumber(userStats?.totalUsers, language)}</span>
                        {userStats?.usersLast30Days != null && (
                            <span className="overview-kpi__hint">
                                {t('staffOverview.newUsersHint', { count: formatNumber(userStats.usersLast30Days, language) })}
                            </span>
                        )}
                    </div>
                    <div className="overview-kpi">
                        <span className="overview-kpi__label">{t('staffAnalytics.premiumUsers')}</span>
                        <span className="overview-kpi__value">{userStatsQuery.isLoading ? '—' : formatNumber(userStats?.brimumeCount, language)}</span>
                    </div>
                    <div className="overview-kpi">
                        <span className="overview-kpi__label">{t('staffAnalytics.promotersCount')}</span>
                        <span className="overview-kpi__value">{userStatsQuery.isLoading ? '—' : formatNumber(userStats?.promotersCount, language)}</span>
                    </div>
                    <div className="overview-kpi">
                        <span className="overview-kpi__label">{t('staffOverview.storageUsed')}</span>
                        <span className="overview-kpi__value">{storageStatsQuery.isLoading ? '—' : formatMb(storageStats?.totalUsedSpaceMB)}</span>
                        {storageStats?.totalFiles != null && (
                            <span className="overview-kpi__hint">
                                {t('staffOverview.storageHint', { count: formatNumber(storageStats.totalFiles, language) })}
                            </span>
                        )}
                    </div>
                </div>
            )}

            <div className="overview-row">
                <AdminCard title={t('staffOverview.needsAttention')} className="overview-row__narrow overview-queues">
                    <ul className="overview-queues__list">
                        {queueItems.map(({ key, to, icon, tone, label, count }) => {
                            const Icon = icon;
                            return (
                            <li key={key}>
                                <Link to={to} className="overview-queues__item">
                                    <span className={`overview-queues__icon overview-queues__icon--${tone}`}><Icon aria-hidden="true" /></span>
                                    <span className="overview-queues__label">
                                        {label}
                                        {count === 0 && <span className="overview-queues__sub">{t('staffOverview.allClear')}</span>}
                                    </span>
                                    <span className="overview-queues__count">{count ?? '—'}</span>
                                </Link>
                            </li>
                            );
                        })}
                    </ul>
                </AdminCard>

                <AdminCard title={t('staffOverview.content')} className="overview-row__wide">
                    {storageStatsQuery.isLoading ? (
                        <LoadingState />
                    ) : storageStatsQuery.error ? (
                        <ErrorState error={storageStatsQuery.error} onRetry={storageStatsQuery.refetch} />
                    ) : (
                        <div className="overview-metrics">
                            {[
                                ['totalFiles', formatNumber(storageStats?.totalFiles, language)],
                                ['completedFiles', formatNumber(storageStats?.completedFiles, language)],
                                ['totalFolders', formatNumber(storageStats?.totalFolders, language)],
                                ['sharedFiles', formatNumber(storageStats?.sharedFiles, language)],
                                ['uniqueSharedUsers', formatNumber(storageStats?.uniqueSharedUsers, language)],
                                ['totalUsedSpace', formatMb(storageStats?.totalUsedSpaceMB)],
                            ].map(([key, value]) => (
                                <div key={key} className="overview-metrics__cell">
                                    <span className="overview-metrics__label">{t(`staffAnalytics.${key}`)}</span>
                                    <span className="overview-metrics__value">{value}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </AdminCard>
            </div>

            <AdminCard
                title={t('staffOverview.activity')}
                actions={
                    <button type="button" className="admin-btn admin-btn--ghost admin-btn--sm" onClick={handleReset}>
                        {t('staffAnalytics.resetRange')}
                    </button>
                }
            >
                <form className="overview-range" onSubmit={handleSubmit}>
                    <label className="admin-field">
                        <span className="admin-field__label">{t('staffAnalytics.from')}</span>
                        <input type="date" className="admin-input" value={form.from} required
                            onChange={(e) => setForm((prev) => ({ ...prev, from: e.target.value }))} />
                    </label>
                    <label className="admin-field">
                        <span className="admin-field__label">{t('staffAnalytics.to')}</span>
                        <input type="date" className="admin-input" value={form.to} required
                            onChange={(e) => setForm((prev) => ({ ...prev, to: e.target.value }))} />
                    </label>
                    <label className="admin-field">
                        <span className="admin-field__label">{t('staffAnalytics.fileId')}</span>
                        <input type="text" className="admin-input" placeholder={t('staffAnalytics.idPlaceholder')} value={form.fileId}
                            onChange={(e) => setForm((prev) => ({ ...prev, fileId: e.target.value }))} />
                    </label>
                    <label className="admin-field">
                        <span className="admin-field__label">{t('staffAnalytics.ownerId')}</span>
                        <input type="text" className="admin-input" placeholder={t('staffAnalytics.idPlaceholder')} value={form.ownerId}
                            onChange={(e) => setForm((prev) => ({ ...prev, ownerId: e.target.value }))} />
                    </label>
                    <button type="submit" className="admin-btn admin-btn--primary overview-range__submit">
                        {t('staffAnalytics.apply')}
                    </button>
                </form>
                {formError && <p className="admin-field__error">{formError}</p>}

                <div className="overview-activity">
                    {summaryQuery.isLoading ? (
                        <LoadingState />
                    ) : summaryQuery.error ? (
                        <ErrorState error={summaryQuery.error} onRetry={summaryQuery.refetch} />
                    ) : (
                        <>
                            <div className="admin-stat-grid">
                                <StatTile label={t('staffAnalytics.views')} value={formatNumber(summary?.totals?.views, language)} hint={rangeHint} />
                                <StatTile label={t('staffAnalytics.downloads')} value={formatNumber(summary?.totals?.downloads, language)} hint={rangeHint} />
                            </div>
                            <p className="admin-field__hint overview-activity__hint">{t('staffAnalytics.viewLogHint')}</p>
                        </>
                    )}
                </div>
            </AdminCard>
        </AdminPage>
    );
}
