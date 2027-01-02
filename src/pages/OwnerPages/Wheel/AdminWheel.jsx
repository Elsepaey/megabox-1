import useStaffRole from '../_shared/useStaffRole';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from 'react-query';
import { MdCasino } from 'react-icons/md';
import { toast } from 'react-toastify';
import { useLanguage } from '../../../context/LanguageContext';
import { wheelAdmin } from '../../../services/admin/wheelAdmin';
import { AdminPage, AdminTable, AdminTabs, FilterBar } from '../_shared/AdminUI';
import useAdminList from '../_shared/useAdminList';
import { formatDate, formatNumber, shortId } from '../_shared/formatters';

const CARD_TYPES = ['premium', 'no_ads', 'free_storage', 'no_prize'];
export default function AdminWheel() {
    const { t, language } = useLanguage();
    const [activeTab, setActiveTab] = useState('cards');
    const { data, isError, refetch } = useQuery('wheel-policy', wheelAdmin.settings, {
        refetchOnWindowFocus: false,
    });
    const ar = language === 'ar';
    const spins = useAdminList('staff:wheel-spins', wheelAdmin.listSpins, {
        initialFilters: { userId: '', cardId: '', prizeType: '', from: '', to: '' },
        enabled: activeTab === 'spins',
    });

    const spinFilterFields = [
        { key: 'userId', label: t('staffWheel.filterUserId'), type: 'text' },
        { key: 'cardId', label: t('staffWheel.filterCardId'), type: 'text' },
        {
            key: 'prizeType',
            label: t('staffWheel.filterPrizeType'),
            type: 'select',
            options: CARD_TYPES.map((ct) => ({
                value: ct,
                label: t(`staffWheel.types.${ct}`),
            })),
        },
        { key: 'from', label: t('staffCommon.from'), type: 'date' },
        { key: 'to', label: t('staffCommon.to'), type: 'date' },
    ];

    const spinColumns = [
        { key: 'configVersion', header: ar ? 'الإصدار' : 'Version', render: (r) => r.configVersion ?? '—' },
        { key: 'kind', header: ar ? 'اللفة' : 'Spin', render: (r) => r.kind ?? '—' },
        { key: 'drawnMb', header: ar ? 'السحب' : 'Draw (MB)', render: (r) => r.drawnMb ?? '—' },
        {
            key: 'createdAt',
            header: t('staffWheel.colSpunAt'),
            render: (row) => formatDate(row.createdAt, language),
        },
        {
            key: 'userId',
            header: t('staffWheel.colUser'),
            render: (row) =>
                row.userId ? <Link to={`/Owner/Users/${row.userId}`}>{shortId(row.userId)}</Link> : '—',
        },
        {
            key: 'cardId',
            header: t('staffWheel.colCard'),
            render: (row) => shortId(row.cardId),
        },
        {
            key: 'prizeType',
            header: t('staffWheel.colType'),
            render: (row) => t(`staffWheel.types.${row.prizeType}`) || row.prizeType,
        },
        {
            key: 'prizeValue',
            header: t('staffWheel.colPrizeValue'),
            render: (row) =>
                row.prizeValue !== null && row.prizeValue !== undefined
                    ? formatNumber(row.prizeValue, language)
                    : '—',
        },
    ];

    return (
        <AdminPage
            icon={MdCasino}
            title={t('staffWheel.title')}
            subtitle={ar ? 'مساحة رفع مؤقتة وسجل اللفات' : 'Temporary upload storage and spin history'}
        >
            <AdminTabs
                active={activeTab}
                onChange={setActiveTab}
                tabs={[
                    { key: 'cards', label: t('staffWheel.tabCards') },
                    { key: 'spins', label: t('staffWheel.tabSpins') },
                ]}
            />

            {activeTab === 'cards' ? (
                isError ? (
                    <button className="admin-btn" onClick={() => refetch()}>
                        {ar ? 'إعادة المحاولة' : 'Retry'}
                    </button>
                ) : data ? (
                    <Settings key={data.settings.version} {...data} ar={ar} reload={refetch} />
                ) : (
                    '…'
                )
            ) : (
                <>
                    <FilterBar
                        fields={spinFilterFields}
                        values={spins.filters}
                        onChange={spins.setFilter}
                        onReset={spins.resetFilters}
                    />
                    <AdminTable
                        title={t('staffWheel.spinsTitle')}
                        columns={spinColumns}
                        rows={spins.rows}
                        loading={spins.isLoading}
                        error={spins.error}
                        onRetry={spins.refetch}
                        meta={spins.meta}
                        onPageChange={spins.setPage}
                    />
                </>
            )}
        </AdminPage>
    );
}

const labels = {
    signupMb: ['New account uploads (MB)', 'رفع الحساب الجديد (MB)'],
    savesMb: ['New account saves (MB)', 'حفظ الحساب الجديد (MB)'],
    firstNoticeDays: ['First reminder (days before expiry)', 'التنبيه الأول قبل الانتهاء بأيام'],
    finalNoticeDays: ['Final reminder (days before expiry)', 'التنبيه الأخير قبل الانتهاء بأيام'],
    capMb: ['Reward cap (MB)', 'حد المكافآت (MB)'],
    durationDays: ['Validity (days)', 'الصلاحية بالأيام'],
    freeDaily: ['Free spins per day', 'لفات مجانية يومياً'],
    adDaily: ['Ad spins per day', 'لفات الإعلانات يومياً'],
    graceDays: ['Grace period (days)', 'المهلة بالأيام'],
    trashDays: ['Trash retention (days)', 'مدة السلة بالأيام'],
    promoterMb: ['Promoter (MB)', 'المروج (MB)'],
    qualifiedMb: ['Qualified promoter (MB)', 'المروج المؤهل (MB)'],
    monthlyTarget: ['Monthly activations', 'التفعيلات الشهرية'],
    commissionPercent: ['First subscription net %', 'نسبة أول اشتراك من الصافي'],
    holdDays: ['Payout hold (days)', 'تعليق الأرباح بالأيام'],
    mb: ['MB', 'ميجابايت'],
    percent: ['Chance %', 'الاحتمال %'],
    country: ['Country (ISO)', 'رمز البلد'],
    viewCpm: ['View payout', 'ربح المشاهدة'],
    downloadCpm: ['Download payout', 'ربح التحميل'],
    viewRevenue: ['View revenue', 'دخل المشاهدة'],
    downloadRevenue: ['Download revenue', 'دخل التحميل'],
};
const grid = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))',
    gap: 12,
    alignItems: 'end',
};
function Settings({ settings, sharedDevices, ar, reload }) {
    const { isOwner } = useStaffRole();
    const [draft, set] = useState(settings);
    const save = useMutation(wheelAdmin.save, {
        onSuccess: () => {
            toast.success(ar ? 'تم الحفظ' : 'Settings saved');
            reload();
        },
        onError: (e) => {
            if (e.response?.status === 409) reload();
        },
    });
    const total = draft.prizes.reduce((n, p) => n + Number(p.percent), 0);
    const field = (key, value, change) => (
        <label key={key} className="admin-field">
            <span className="admin-field__label">{labels[key][Number(ar)]}</span>
            <input
                required
                className="admin-input"
                type={key === 'country' ? 'text' : 'number'}
                min="0"
                step={/Cpm|Revenue/.test(key) ? 'any' : 1}
                value={value}
                onChange={(e) =>
                    change(
                        key === 'country'
                            ? e.target.value.toUpperCase()
                            : e.target.value === ''
                              ? ''
                              : Number(e.target.value),
                    )
                }
            />
        </label>
    );
    const rows = (name, initial, max) => (
        <>
            {draft[name].map((row, i) => (
                <div style={grid} key={i}>
                    {Object.keys(initial).map((k) =>
                        field(k, row[k], (v) =>
                            set({
                                ...draft,
                                [name]: draft[name].map((r, j) => (j === i ? { ...r, [k]: v } : r)),
                            }),
                        ),
                    )}
                    <button
                        type="button"
                        className="admin-btn admin-btn--secondary"
                        disabled={name === 'prizes' && draft.prizes.length <= 2}
                        onClick={() => set({ ...draft, [name]: draft[name].filter((_, j) => j !== i) })}
                    >
                        {ar ? 'حذف' : 'Remove'}
                    </button>
                </div>
            ))}
            <button
                type="button"
                className="admin-btn admin-btn--secondary"
                disabled={draft[name].length >= max}
                onClick={() => set({ ...draft, [name]: [...draft[name], initial] })}
            >
                {ar ? 'إضافة' : 'Add row'}
            </button>
        </>
    );
    return (
        <>
            <form
                className="admin-form admin-card"
                style={{ padding: 20, display: 'grid', gap: 16 }}
                onSubmit={(e) => {
                    e.preventDefault();
                    save.mutate(draft);
                }}
            >
                <h3>
                    {ar ? 'الإعدادات · إصدار' : 'Settings · version'} {draft.version}
                </h3>
                <div style={grid}>
                    {Object.keys(settings)
                        .filter((k) => typeof settings[k] === 'number' && k !== 'version')
                        .map((k) => field(k, draft[k], (v) => set({ ...draft, [k]: v })))}
                </div>
                <h3>
                    {ar ? 'الجوائز' : 'Prizes'} · {total} / 100%
                </h3>
                {rows('prizes', { mb: 1024, percent: 1 }, 7)}
                <h3>{ar ? 'الأسعار والدخل بالدولار لكل ألف' : 'Payout and revenue in USD per 1,000'}</h3>
                {rows(
                    'rates',
                    { country: '', viewCpm: 0, downloadCpm: 0, viewRevenue: 0, downloadRevenue: 0 },
                    250,
                )}
                <button
                    type="submit"
                    className="admin-btn admin-btn--primary"
                    disabled={!isOwner || total !== 100 || save.isLoading}
                >
                    {ar ? 'حفظ إصدار جديد' : 'Save new version'}
                </button>
                <details>
                    <summary>
                        {ar ? 'أجهزة متعددة الحسابات اليوم' : 'Devices with multiple accounts today'} (
                        {sharedDevices.length})
                    </summary>
                    {sharedDevices.map((device) => (
                        <p key={device._id}>
                            {device._id.slice(0, 10)} · {device.accounts.join(', ')}
                        </p>
                    ))}
                </details>
            </form>
            {isOwner && <OrderForm ar={ar} />}
        </>
    );
}

function OrderForm({ ar }) {
    const [orderId, identify] = useState('');
    const [netCents, price] = useState('');
    const [refund, reverse] = useState(false);
    const action = useMutation(wheelAdmin.reconcile, {
        onSuccess: () => {
            toast.success(ar ? 'تم تسجيل العملية' : 'Order recorded');
            identify('');
            price('');
            reverse(false);
        },
    });
    return (
        <form
            className="admin-card"
            style={{ ...grid, padding: 20, marginTop: 16 }}
            onSubmit={(event) => {
                event.preventDefault();
                if (window.confirm((ar ? 'تأكيد العملية للطلب ' : 'Confirm reconciliation for ') + orderId))
                    action.mutate({ orderId: orderId.trim(), netCents: Number(netCents), refund });
            }}
        >
            <label className="admin-field">
                Google Play order ID
                <input
                    className="admin-input"
                    required
                    value={orderId}
                    onChange={(e) => identify(e.target.value)}
                />
            </label>
            <label className="admin-field">
                {ar ? 'الصافي بالسنت الأمريكي' : 'Net proceeds (US cents)'}
                <input
                    className="admin-input"
                    required
                    disabled={refund}
                    type="number"
                    min="1"
                    step="1"
                    value={netCents}
                    onChange={(e) => price(e.target.value)}
                />
            </label>
            <label>
                <input type="checkbox" checked={refund} onChange={(e) => reverse(e.target.checked)} />{' '}
                {ar ? 'استرداد كامل' : 'Full refund'}
            </label>
            <button className="admin-btn admin-btn--primary" disabled={action.isLoading}>
                {ar ? 'تسوية العمولة' : 'Reconcile commission'}
            </button>
        </form>
    );
}
