import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from 'react-query';
import { useCookies } from 'react-cookie';
import { jwtDecode } from 'jwt-decode';
import { useLanguage } from '../../context/LanguageContext';
import { promoterReferralService as service } from '../../services/promoterReferralService';
import { referralLink } from '../../utils/referralLink';
import './Referral.scss';

const STATUSES = ['Pending', 'Active', 'Under Review', 'Suspended', 'Rejected', 'Expired', 'Cancelled'];
const MONEY_KEYS = ['base', 'earned', 'net', 'pending', 'frozen', 'approved', 'reserved', 'paid', 'reversed', 'debt'];
const QUERY_NAMES = ['promoterReferralSummary', 'promoterReferralList', 'promoterReferralDetail', 'promoterReferralMovements'];
const QUERY_OPTIONS = { cacheTime: 0, refetchOnWindowFocus: true, refetchOnMount: 'always', retry: false };
const MAX_DELAY = 2147483647;
const stamp = async (promise) => ({ ...(await promise), receivedAt: performance.now() });
const money = (value) => value == null ? '—' : `${String(value).replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1')} USD`;
const percent = (bps) => bps == null ? '—' : `${bps / 100}%`;
const remainingMs = (row, snapshot) => new Date(row.expiresAt).getTime() - new Date(snapshot.serverTime).getTime() - (performance.now() - snapshot.receivedAt);

function remaining(row, snapshot, text) {
    if (row.status === 'Expired') return text.now;
    if (['Cancelled', 'Rejected'].includes(row.status)) return text.closed;
    if (!row.expiresAt) return text.noEnd;
    const ms = remainingMs(row, snapshot);
    if (ms <= 0) return text.now;
    const minutes = Math.ceil(ms / 60000);
    return `${Math.floor(minutes / 1440)} ${text.days} ${Math.floor(minutes % 1440 / 60)} ${text.hours} ${minutes % 60} ${text.minutes}`;
}

function Pager({ meta, page, setPage, text }) {
    if (!meta || meta.totalPages <= 1) return null;
    return (
        <nav className="ref9-pager" aria-label={text.page}>
            <button disabled={!meta.hasPrev} onClick={() => setPage(page - 1)}>{text.previous}</button>
            <span>{text.page} {page} {text.of} {meta.totalPages}</span>
            <button disabled={!meta.hasNext} onClick={() => setPage(page + 1)}>{text.next}</button>
        </nav>
    );
}

function QueryState({ query, text, children }) {
    if (query.isError) return <div role="alert"><p>{text.error}</p><button onClick={() => query.refetch()}>{text.retry}</button></div>;
    if (!query.data) return <p role="status">{text.load}</p>;
    return children(query.data);
}

function Cards({ items }) {
    return (
        <div className="ref9-grid">
            {items.map(([key, label, value, ltr]) => (
                <div className="ref9-card" key={key}>
                    <span>{label}</span><strong dir={ltr ? 'ltr' : undefined}>{value}</strong>
                </div>
            ))}
        </div>
    );
}

function MoneyGrid({ values, text, available = false }) {
    return <Cards items={[...MONEY_KEYS, ...(available ? ['available'] : [])].map(key => [key, text[key], money(values?.[key]), true])} />;
}

function Summary({ query, text, date }) {
    const [notice, setNotice] = useState('');
    const copy = async (link) => {
        try { await navigator.clipboard.writeText(link); setNotice(text.copied); }
        catch { setNotice(text.copyError); }
    };
    const share = async (link) => {
        try { await navigator.share({ title: text.title, url: link }); }
        catch (error) { if (error.name !== 'AbortError') setNotice(text.shareError); }
    };
    return (
        <QueryState query={query} text={text}>{data => {
            const link = data.referralLink ? referralLink(data.referralLink) : '';
            const terms = [
                ['admission', text[data.admission]], ['accrual', text[data.accrual]],
                ['payouts', data.payoutsEnabled ? text.enabled : text.disabled],
                ['rate', percent(data.rateBps)], ['duration', `${data.durationDays} ${text.days}`],
                ['usage', `${data.used} / ${data.maxReferrals || text.unlimited}`],
                ...(data.campaign ? [['campaignName', data.campaign], ['starts', date(data.startsAt)], ['ends', date(data.endsAt)]] : []),
            ];
            const counts = [['total', data.total], ['promoters', data.promoters], ['registrations', data.registrations], ...STATUSES.map(status => [status, data.counts[status]])];
            return <>
                <section className="ref9-panel ref9-hero">
                    <h2>{text.link}</h2>
                    {data.admission === 'open' && link && (
                        <div className="ref9-link">
                            <input aria-label={text.link} value={link} readOnly dir="ltr" />
                            <button onClick={() => copy(link)}>{text.copy}</button>
                            {navigator.share && <button onClick={() => share(link)}>{text.share}</button>}
                        </div>
                    )}
                    <p role="status">{notice}</p>
                    <p>{text.rules}</p>
                    <Cards items={terms.map(([key, value]) => [key, text[key], value])} />
                </section>
                <section className="ref9-panel">
                    <h2>{text.counts}</h2>
                    <Cards items={counts.map(([key, value]) => [key, text[key], value])} />
                </section>
                <section className="ref9-panel">
                    <h2>{text.finances}</h2>
                    <p>{text.financeNote}</p>
                    <MoneyGrid values={data.money} text={text} available />
                    <small>{text.asOf}: {date(data.serverTime)}</small>
                </section>
            </>;
        }}</QueryState>
    );
}

function ReferralList({ query, text, date, page, setPage, search, setSearch, status, setStatus, openDetails }) {
    const columns = ['name', 'status', 'referred', 'start', 'end', 'remaining', 'rate', 'base', 'earned'];
    return (
        <section className="ref9-panel">
            <h2>{text.counts}</h2>
            <div className="ref9-filters">
                <label>{text.search}<input maxLength={100} value={search} onChange={e => setSearch(e.target.value)} /></label>
                <label>{text.status}
                    <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
                        <option value="">{text.all}</option>
                        {STATUSES.map(value => <option key={value} value={value}>{text[value]}</option>)}
                    </select>
                </label>
            </div>
            <QueryState query={query} text={text}>{data => <>
                {data.data.length === 0 ? <p>{text.empty}</p> : (
                    <div className="ref9-table-wrap">
                        <table>
                            <thead><tr>{columns.map(key => <th scope="col" key={key}>{text[key]}</th>)}<th scope="col">{text.details}</th></tr></thead>
                            <tbody>{data.data.map(row => {
                                const cells = {
                                    name: <>{row.displayName || text.unknown}{!row.isPromoter && <small>{text.notEnrolled}</small>}</>,
                                    status: text[row.status], referred: date(row.referredAt), start: date(row.approvedAt), end: date(row.expiresAt),
                                    remaining: remaining(row, data, text), rate: percent(row.rateBps),
                                    base: money(row.money?.base), earned: money(row.money?.earned),
                                };
                                return <tr key={row.id}>
                                    {columns.map(key => <td key={key} data-label={text[key]}><bdi>{cells[key]}</bdi></td>)}
                                    <td><button aria-label={`${text.details}: ${row.displayName || text.unknown}`} onClick={event => openDetails(row.id, event.currentTarget)}>{text.details}</button></td>
                                </tr>;
                            })}</tbody>
                        </table>
                    </div>
                )}
                <Pager meta={data.meta} page={page} setPage={setPage} text={text} />
            </>}</QueryState>
        </section>
    );
}

function Details({ detail, movements, text, date, page, setPage, close, headingRef }) {
    return (
        <section className="ref9-panel" aria-labelledby="ref9-details-heading">
            <div className="ref9-header">
                <h2 id="ref9-details-heading" ref={headingRef} tabIndex={-1}>{text.details}</h2>
                <button onClick={close}>{text.close}</button>
            </div>
            <QueryState query={detail} text={text}>{row => <>
                <h3>{row.displayName || text.unknown}</h3>
                <p>{text[row.status]} · {text.referred}: {date(row.referredAt)} · {text.start}: {date(row.approvedAt)} · {text.end}: {date(row.expiresAt)} · {remaining(row, row, text)} · {percent(row.rateBps)}</p>
                {(row.reviewOpen || ['Under Review', 'Suspended', 'Rejected'].includes(row.status)) && <p>{text.hold}</p>}
                <MoneyGrid values={row.money} text={text} />
                <h3>{text.periods}</h3>
                {row.periods.length ? <ul>{row.periods.map((period, i) => (
                    <li key={`${period.from}-${i}`}>{text.from}: {date(period.from)} — {text.to}: {period.to ? date(period.to) : text.ongoing} · {percent(period.rateBps)}</li>
                ))}</ul> : <p>{text.noPeriods}</p>}
            </>}</QueryState>
            <h3>{text.movements}</h3>
            <p>{text.movementNote}</p>
            <QueryState query={movements} text={text}>{data => <>
                {data.data.length ? <ul>{data.data.map(item => (
                    <li key={item.id}>{date(item.at)} — {text[item.kind]} — <span dir="ltr">{money(item.amount)}</span></li>
                ))}</ul> : <p>{text.noMovements}</p>}
                <Pager meta={data.meta} page={page} setPage={setPage} text={text} />
            </>}</QueryState>
        </section>
    );
}

function Dashboard({ account }) {
    const { language, t } = useLanguage();
    const text = t('promoterReferral');
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [status, setStatus] = useState('');
    const [selected, setSelected] = useState(null);
    const [movementPage, setMovementPage] = useState(1);
    const [, setTick] = useState(0);
    const headingRef = useRef(null);
    const openerRef = useRef(null);
    const summary = useQuery(['promoterReferralSummary', account], () => stamp(service.summary()), QUERY_OPTIONS);
    const list = useQuery(['promoterReferralList', account, page, debouncedSearch, status], () => stamp(service.list({ page, q: debouncedSearch, status })), QUERY_OPTIONS);
    const detail = useQuery(['promoterReferralDetail', account, selected], () => stamp(service.detail(selected)), { ...QUERY_OPTIONS, enabled: !!selected });
    const movements = useQuery(['promoterReferralMovements', account, selected, movementPage], () => service.movements(selected, movementPage), { ...QUERY_OPTIONS, enabled: !!selected });
    const refresh = useCallback(() => {
        queryClient.invalidateQueries({ predicate: query => QUERY_NAMES.includes(query.queryKey[0]) && query.queryKey[1] === account });
    }, [queryClient, account]);
    const date = value => value ? new Date(value).toLocaleString(language === 'ar' ? 'ar' : 'en') : '—';

    useEffect(() => {
        const timer = setTimeout(() => { setPage(1); setDebouncedSearch(search.trim()); }, 350);
        return () => clearTimeout(timer);
    }, [search]);
    useEffect(() => {
        const timer = setInterval(() => setTick(value => value + 1), 30000);
        return () => clearInterval(timer);
    }, []);
    useEffect(() => {
        const snapshots = [list.data, detail.data].filter(Boolean);
        const delays = snapshots.flatMap(snapshot => (snapshot.data || [snapshot])
            .filter(row => row.expiresAt && !['Expired', 'Cancelled', 'Rejected'].includes(row.status))
            .map(row => remainingMs(row, snapshot)).filter(ms => ms > 0));
        if (!delays.length) return undefined;
        const deadline = performance.now() + Math.min(...delays) + 50;
        let timer;
        const schedule = () => {
            const delay = deadline - performance.now();
            if (delay <= 0) refresh();
            else timer = setTimeout(schedule, Math.min(delay, MAX_DELAY));
        };
        schedule();
        return () => clearTimeout(timer);
    }, [list.data, detail.data, refresh]);
    useEffect(() => {
        if (selected && headingRef.current) {
            headingRef.current.focus();
            headingRef.current.scrollIntoView({ block: 'start' });
        }
    }, [selected]);
    const openDetails = (id, opener) => {
        openerRef.current = opener;
        setMovementPage(1);
        if (id === selected) {
            headingRef.current?.focus();
            headingRef.current?.scrollIntoView({ block: 'start' });
        } else {
            setSelected(id);
        }
    };
    const closeDetails = () => { setSelected(null); openerRef.current?.focus(); };

    return (
        <main className="ref9" dir={language === 'ar' ? 'rtl' : 'ltr'}>
            <header className="ref9-header">
                <h1>{text.title}</h1>
                <button onClick={refresh}>{summary.isFetching || list.isFetching ? text.refreshing : text.refresh}</button>
            </header>
            <Summary query={summary} text={text} date={date} />
            <ReferralList query={list} text={text} date={date} page={page} setPage={setPage} search={search} setSearch={setSearch} status={status} setStatus={setStatus} openDetails={openDetails} />
            {selected && <Details detail={detail} movements={movements} text={text} date={date} page={movementPage} setPage={setMovementPage} close={closeDetails} headingRef={headingRef} />}
        </main>
    );
}

export default function Referral() {
    const [cookies] = useCookies(['MegaBox'], { doNotParse: true });
    let account;
    try {
        account = jwtDecode(cookies.MegaBox).id;
    } catch {
        return null; // LoginProtector handles missing and expired sessions.
    }
    return account ? <Dashboard key={account} account={account} /> : null;
}
