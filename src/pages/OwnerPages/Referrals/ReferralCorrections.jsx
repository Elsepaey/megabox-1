import React, { useRef, useState } from 'react';
import { useQuery } from 'react-query';
import { useLanguage } from '../../../context/LanguageContext';
import corrections from '../../../services/admin/referralCorrectionsAdmin';
import { apiErrorMessage, apiErrorStatus } from '../../../services/admin/adminApi';
import { AdminCard, AdminTable } from '../_shared/AdminUI';
import { formatDate } from '../_shared/formatters';

const validDelta = value => /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
const objectId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('');

export default function ReferralCorrections({ scope, can }) {
    const { t, language } = useLanguage();
    const tr = key => t(`adminReferralCorrections.${key}`);
    const [sourceId, setSourceId] = useState('');
    const [delta, setDelta] = useState('');
    const [reference, setReference] = useState('');
    const [reason, setReason] = useState('');
    const [preview, setPreview] = useState(null);
    const [filter, setFilter] = useState({ sourceId: '', status: '' });
    const [filterInput, setFilterInput] = useState({ sourceId: '', status: '' });
    const [page, setPage] = useState(1);
    const [decision, setDecision] = useState(null);
    const [decisionReason, setDecisionReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState('');
    const createCommand = useRef(null);
    const decisionCommand = useRef(null);
    const list = useQuery(['referral-corrections', scope, filter, page], () => corrections.list({ ...filter, page, limit: 20 }), { retry: false, refetchOnWindowFocus: false, cacheTime: 0 });
    const previewSource = async event => {
        event.preventDefault(); setError(null); setNotice(''); setPreview(null);
        if (!validDelta(delta)) { setError(new Error(tr('invalidDelta'))); return; }
        setBusy(true);
        try { setPreview({ ...(await corrections.preview({ sourceId: sourceId.trim(), deltaMicros: Number(delta) })), previewDelta: Number(delta) }); }
        catch (failure) { setError(failure); }
        finally { setBusy(false); }
    };
    const submit = async event => {
        event.preventDefault(); setError(null); setNotice('');
        if (!preview || !validDelta(delta) || preview.sourceId.toLowerCase() !== sourceId.trim().toLowerCase() || preview.previewDelta !== Number(delta)) return;
        const body = { sourceId: sourceId.trim(), deltaMicros: Number(delta), reference: reference.trim(), reason: reason.trim(),
            revision: 0, expectedLotVersion: preview.lotVersion, expectedReversedMicros: preview.reversedMicros };
        const signature = JSON.stringify(body);
        if (createCommand.current?.signature !== signature) createCommand.current = { signature, id: objectId(), requestId: crypto.randomUUID() };
        setBusy(true);
        try {
            await corrections.create({ ...body, id: createCommand.current.id, requestId: createCommand.current.requestId });
            createCommand.current = null; setPreview(null); setReference(''); setReason(''); setNotice('requested'); list.refetch();
        } catch (failure) { setError(failure); if (apiErrorStatus(failure) === 409) setPreview(null); }
        finally { setBusy(false); }
    };
    const decide = async event => {
        event.preventDefault(); setError(null); setNotice('');
        const body = { action: decision.action, reason: decisionReason.trim(), revision: decision.row.revision };
        const signature = JSON.stringify({ id: decision.row.id, ...body });
        if (decisionCommand.current?.signature !== signature) decisionCommand.current = { signature, requestId: crypto.randomUUID() };
        setBusy(true);
        try {
            await corrections.decide(decision.row.id, { ...body, requestId: decisionCommand.current.requestId });
            decisionCommand.current = null; setDecision(null); setDecisionReason(''); setNotice('decided'); list.refetch();
        } catch (failure) { setError(failure); if (apiErrorStatus(failure) === 409) { setDecision(null); list.refetch(); } }
        finally { setBusy(false); }
    };
    const columns = [
        { key: 'createdAt', header: tr('createdAt'), render: row => formatDate(row.createdAt, language) },
        ...['id', 'sourceId', 'reference', 'deltaMicros', 'status', 'reason', 'requesterId', 'deciderId', 'decisionReason'].map(key => ({ key, header: tr(key), render: row => <bdi>{row[key] || '—'}</bdi> })),
        { key: 'audit', header: tr('auditSubject'), render: row => <bdi>correction:{row.id}</bdi> },
        { key: 'actions', header: tr('actions'), render: row => row.status === 'pending' && can('finance') && <div>
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => { setSourceId(String(row.sourceId)); setDelta(String(row.deltaMicros)); setPreview(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{tr('preview')}</button>{' '}
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => { setDecision({ row, action: 'approve' }); setDecisionReason(''); setError(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{tr('approve')}</button>{' '}
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => { setDecision({ row, action: 'reject' }); setDecisionReason(''); setError(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{tr('reject')}</button>
        </div> },
    ];
    const details = ['beneficiaryId', 'earnerId', 'referralId', 'earnedAt', 'rateBps', 'baseMicros', 'reversedMicros', 'remainingMicros', 'originalAmount', 'priorReversed', 'correctionAmount', 'lotEarned', 'lotReversed', 'lotPaid', 'lotReserved', 'lotAvailableBefore', 'lotAvailableAfter', 'paidDebtBefore', 'paidDebtAfter', 'reservedShortfallBefore', 'reservedShortfallAfter', 'frozen', 'mature'];
    return <>
        <AdminCard title={tr('title')}><div className="referral-finance__body">
            <p>{tr('hint')}</p>
            {error && <p role="alert">{apiErrorMessage(error)}</p>}{notice && <p role="status">{tr(notice)}</p>}
            <form onSubmit={previewSource}>
                <label className="admin-field"><span className="admin-field__label">{tr('sourceId')}</span><input className="admin-input" dir="ltr" required pattern="[a-fA-F0-9]{24}" value={sourceId} onChange={e => { setSourceId(e.target.value); setPreview(null); }} /></label>
                <label className="admin-field"><span className="admin-field__label">{tr('deltaMicros')}</span><input className="admin-input" dir="ltr" inputMode="numeric" pattern="[0-9]+" required value={delta} onChange={e => { setDelta(e.target.value); setPreview(null); }} /></label>
                <button className="admin-btn admin-btn--secondary" disabled={busy}>{tr('preview')}</button>
            </form>
            {preview && preview.sourceId.toLowerCase() === sourceId.trim().toLowerCase() && preview.previewDelta === Number(delta) && <><p>{tr('previewHint')}</p><dl className="referral-finance__summary">{details.map(key => <div key={key}><dt>{tr(key)}</dt><dd><bdi>{key === 'earnedAt' ? formatDate(preview[key], language) : typeof preview[key] === 'boolean' ? tr(preview[key] ? 'yes' : 'no') : String(preview[key])}</bdi></dd></div>)}</dl>
                <form onSubmit={submit}>
                    <label className="admin-field"><span className="admin-field__label">{tr('reference')}</span><input className="admin-input" required minLength={3} maxLength={120} value={reference} onChange={e => setReference(e.target.value)} /></label>
                    <label className="admin-field"><span className="admin-field__label">{tr('reason')}</span><textarea className="admin-input admin-input--textarea" required minLength={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label>
                    <button className="admin-btn admin-btn--primary" disabled={busy}>{tr('request')}</button>
                </form></>}
            {decision && <form onSubmit={decide}>
                <h3>{tr(decision.action)}: <bdi>{decision.row.id}</bdi></h3>
                <p>{tr('decisionHint')}</p>
                <label className="admin-field"><span className="admin-field__label">{tr('decisionReason')}</span><textarea className="admin-input admin-input--textarea" required minLength={3} maxLength={500} value={decisionReason} onChange={e => setDecisionReason(e.target.value)} /></label>
                <button className="admin-btn admin-btn--primary" disabled={busy}>{tr('confirm')}</button>{' '}
                <button type="button" className="admin-btn admin-btn--secondary" disabled={busy} onClick={() => setDecision(null)}>{tr('cancel')}</button>
            </form>}
        </div></AdminCard>
        <form className="admin-filter-bar" onSubmit={event => { event.preventDefault(); setPage(1); setFilter({ ...filterInput, sourceId: filterInput.sourceId.trim() }); }}>
            <label className="admin-field"><span className="admin-field__label">{tr('sourceId')}</span><input className="admin-input" dir="ltr" pattern="[a-fA-F0-9]{24}" value={filterInput.sourceId} onChange={e => setFilterInput({ ...filterInput, sourceId: e.target.value })} /></label>
            <label className="admin-field"><span className="admin-field__label">{tr('status')}</span><select className="admin-input" value={filterInput.status} onChange={e => setFilterInput({ ...filterInput, status: e.target.value })}><option value="">{tr('all')}</option>{['pending', 'approved', 'rejected'].map(status => <option key={status} value={status}>{tr(status)}</option>)}</select></label>
            <button className="admin-btn admin-btn--secondary">{tr('filter')}</button>
        </form>
        <AdminTable columns={columns} rows={list.data?.data || []} rowKey="id" loading={list.isLoading} error={list.error} onRetry={list.refetch} meta={list.data?.meta} onPageChange={setPage} />
    </>;
}
