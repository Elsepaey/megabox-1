import React, { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from 'react-query';
import { useCookies } from 'react-cookie';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { userService } from '../../services';
import { ToastOptions } from '../../helpers/ToastOptions';
import useStaffRole from '../../pages/OwnerPages/_shared/useStaffRole';
import AdminSidebar from './AdminSidebar';
import AdminTopbar from './AdminTopbar';
import './AdminShell.scss';

// Staff dashboard frame: grouped sidebar (drawer on small screens),
// top bar, and the page outlet.
export default function AdminShell() {
    const { t } = useLanguage();
    const { logout } = useAuth();
    const { role } = useStaffRole();
    const [Token] = useCookies(['MegaBox']);
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);

    const { data: user } = useQuery(
        ['userAccount'],
        () => userService.getUserInfo(Token.MegaBox),
        { enabled: !!Token.MegaBox, retry: false, refetchOnWindowFocus: false },
    );

    useEffect(() => {
        setMenuOpen(false);
        window.scrollTo(0, 0);
    }, [pathname]);

    // Keep the page from scrolling behind the open drawer (html is the scroller).
    useEffect(() => {
        document.documentElement.style.overflow = menuOpen ? 'hidden' : '';
        return () => { document.documentElement.style.overflow = ''; };
    }, [menuOpen]);

    const closeMenu = useCallback(() => setMenuOpen(false), []);

    const handleLogout = async () => {
        await logout();
        toast.success(t('common.logoutSuccess') || 'Logged out successfully', ToastOptions('success'));
        navigate('/login');
    };

    return (
        <div className="admin-shell">
            <AdminSidebar
                open={menuOpen}
                onClose={closeMenu}
                user={user}
                roleLabel={role ? t(`staffShell.roles.${role}`) : ''}
                onLogout={handleLogout}
            />
            <div className="admin-shell__main">
                <AdminTopbar onOpenMenu={() => setMenuOpen(true)} />
                <main className="admin-shell__content">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
