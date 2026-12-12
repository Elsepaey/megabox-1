import React from 'react';
import { useLocation } from 'react-router-dom';
import { HiBars3, HiChevronRight, HiChevronLeft, HiOutlineMoon, HiOutlineSun, HiOutlineLanguage } from 'react-icons/hi2';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { findActiveNav } from './adminNav';

export default function AdminTopbar({ onOpenMenu }) {
    const { t, language, changeLanguage } = useLanguage();
    const { theme, toggleTheme } = useTheme();
    const { pathname } = useLocation();
    const active = findActiveNav(pathname);
    const isProfile = pathname.toLowerCase().startsWith('/owner/profile');
    const Chevron = language === 'ar' ? HiChevronLeft : HiChevronRight;

    return (
        <header className="admin-topbar">
            <button type="button" className="admin-topbar__menu admin-icon-btn" onClick={onOpenMenu} aria-label={t('staffShell.openMenu')}>
                <HiBars3 aria-hidden="true" />
            </button>

            <div className="admin-topbar__crumbs">
                {active ? (
                    <>
                        <span className="admin-topbar__section">{t(`staffShell.groups.${active.group.key}`)}</span>
                        <Chevron className="admin-topbar__sep" aria-hidden="true" />
                        <span className="admin-topbar__page">{t(`staffNav.${active.item.key}`)}</span>
                    </>
                ) : (
                    <span className="admin-topbar__page">{isProfile ? t('staffShell.profile') : t('staffShell.console')}</span>
                )}
            </div>

            <div className="admin-topbar__actions">
                <button
                    type="button"
                    className="admin-topbar__lang"
                    onClick={() => changeLanguage(language === 'en' ? 'ar' : 'en')}
                    aria-label={t('staffShell.switchLanguage')}
                >
                    <HiOutlineLanguage aria-hidden="true" />
                    <span>{language === 'en' ? 'العربية' : 'English'}</span>
                </button>
                <button
                    type="button"
                    className="admin-icon-btn"
                    onClick={toggleTheme}
                    aria-label={theme === 'dark' ? t('staffShell.lightMode') : t('staffShell.darkMode')}
                    title={theme === 'dark' ? t('staffShell.lightMode') : t('staffShell.darkMode')}
                >
                    {theme === 'dark' ? <HiOutlineSun aria-hidden="true" /> : <HiOutlineMoon aria-hidden="true" />}
                </button>
            </div>
        </header>
    );
}
