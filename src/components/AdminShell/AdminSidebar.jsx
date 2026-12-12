import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { HiOutlineMagnifyingGlass, HiOutlineArrowRightOnRectangle, HiXMark } from 'react-icons/hi2';
import { useLanguage } from '../../context/LanguageContext';
import { ADMIN_NAV, isNavItemActive } from './adminNav';
import useStaffQueues from './useStaffQueues';

function BrandMark() {
    return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8" />
        </svg>
    );
}

export default function AdminSidebar({ open, onClose, user, roleLabel, onLogout }) {
    const { t } = useLanguage();
    const { pathname } = useLocation();
    const queues = useStaffQueues();
    const [query, setQuery] = useState('');
    const searchRef = useRef(null);

    // Ctrl/Cmd + K focuses "Jump to page".
    useEffect(() => {
        const onKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                searchRef.current?.focus();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Escape closes the mobile drawer.
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => e.key === 'Escape' && onClose?.();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    const groups = useMemo(() => {
        const q = query.trim().toLowerCase();
        return ADMIN_NAV.map((group) => ({
            ...group,
            items: group.items.filter((item) => !q || t(`staffNav.${item.key}`).toLowerCase().includes(q)),
        })).filter((group) => group.items.length);
    }, [query, t]);

    const onSearchKey = (e) => {
        if (e.key === 'Escape') setQuery('');
    };

    const initials = (user?.username || user?.email || 'MB')
        .split(/[\s@._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('');

    return (
        <>
            <div className={`admin-sidebar-backdrop ${open ? 'is-open' : ''}`} onClick={onClose} aria-hidden="true" />
            <aside className={`admin-sidebar ${open ? 'is-open' : ''}`} aria-label={t('staffShell.navLabel')}>
                <div className="admin-sidebar__brand">
                    <Link to="/Owner" className="admin-sidebar__logo" onClick={onClose}>
                        <span className="admin-sidebar__logo-mark"><BrandMark /></span>
                        <span className="admin-sidebar__logo-text">
                            <strong>MegaBox</strong>
                            <span>{t('staffShell.console')}</span>
                        </span>
                    </Link>
                    <button type="button" className="admin-sidebar__close" onClick={onClose} aria-label={t('staffShell.closeMenu')}>
                        <HiXMark />
                    </button>
                </div>

                <label className="admin-sidebar__search">
                    <HiOutlineMagnifyingGlass aria-hidden="true" />
                    <input
                        ref={searchRef}
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={onSearchKey}
                        placeholder={t('staffShell.jumpTo')}
                        aria-label={t('staffShell.jumpTo')}
                    />
                    <kbd>Ctrl K</kbd>
                </label>

                <nav className="admin-sidebar__nav">
                    {groups.length === 0 && <p className="admin-sidebar__empty">{t('staffShell.noMatches')}</p>}
                    {groups.map((group) => (
                        <div key={group.key} className="admin-sidebar__group">
                            <span className="admin-sidebar__group-label">{t(`staffShell.groups.${group.key}`)}</span>
                            {group.items.map((item) => {
                                const Icon = item.icon;
                                const active = isNavItemActive(item, pathname);
                                const count = item.queue ? queues[item.queue] : 0;
                                return (
                                    <NavLink
                                        key={item.key}
                                        to={item.path}
                                        end={item.exact}
                                        onClick={() => { setQuery(''); onClose?.(); }}
                                        className={`admin-sidebar__link ${active ? 'is-active' : ''}`}
                                        aria-current={active ? 'page' : undefined}
                                    >
                                        <Icon className="admin-sidebar__icon" aria-hidden="true" />
                                        <span className="admin-sidebar__label">{t(`staffNav.${item.key}`)}</span>
                                        {count > 0 && (
                                            <span className="admin-sidebar__badge" aria-label={t('staffShell.pendingCount', { count })}>
                                                {count > 99 ? '99+' : count}
                                            </span>
                                        )}
                                    </NavLink>
                                );
                            })}
                        </div>
                    ))}
                </nav>

                <div className="admin-sidebar__footer">
                    <Link to="/Owner/profile" className="admin-sidebar__user" onClick={onClose}>
                        <span className="admin-sidebar__avatar">{initials}</span>
                        <span className="admin-sidebar__user-text">
                            <strong>{user?.username || t('staffShell.profile')}</strong>
                            <span>{roleLabel}</span>
                        </span>
                    </Link>
                    <button type="button" className="admin-sidebar__logout" onClick={onLogout} aria-label={t('staffShell.logout')} title={t('staffShell.logout')}>
                        <HiOutlineArrowRightOnRectangle aria-hidden="true" />
                    </button>
                </div>
            </aside>
        </>
    );
}
