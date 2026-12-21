import {
    HiOutlineSquares2X2,
    HiOutlineUsers,
    HiOutlineMegaphone,
    HiOutlineUserGroup,
    HiOutlineFlag,
    HiOutlineChatBubbleLeftRight,
    HiOutlineBanknotes,
    HiOutlineWallet,
    HiOutlineRectangleStack,
    HiOutlineCreditCard,
    HiOutlineDocument,
    HiOutlineFolder,
    HiOutlineLink,
    HiOutlineTv,
    HiOutlineBell,
    HiOutlineSparkles,
    HiOutlinePhoto,
    HiOutlineServerStack,
    HiOutlineCog6Tooth,
    HiOutlineScale,
    HiOutlineArchiveBox,
    HiOutlineDocumentMagnifyingGlass,
} from 'react-icons/hi2';

// Staff navigation, grouped. `queue` names a pending-count source from
// useStaffQueues; `match` lists extra path prefixes that mark the item active.
export const ADMIN_NAV = [
    {
        key: 'overview',
        items: [
            { key: 'analytics', path: '/Owner', icon: HiOutlineSquares2X2, exact: true },
        ],
    },
    {
        key: 'people',
        items: [
            { key: 'users', path: '/Owner/Users', icon: HiOutlineUsers, match: ['/Owner/UserStats'] },
            { key: 'promoters', path: '/Owner/AllPromoters', icon: HiOutlineMegaphone, match: ['/Owner/Promoter/'] },
            { key: 'referrals', path: '/Owner/Referrals', icon: HiOutlineUserGroup },
        ],
    },
    {
        key: 'moderation',
        items: [
            { key: 'reports', path: '/Owner/Reports', icon: HiOutlineFlag, queue: 'reports' },
            { key: 'complaints', path: '/Owner/Complaints', icon: HiOutlineChatBubbleLeftRight, queue: 'complaints' },
        ],
    },
    {
        key: 'money',
        items: [
            { key: 'withdrawals', path: '/Owner/Withdrawals', icon: HiOutlineBanknotes, queue: 'withdrawals' },
            { key: 'paymentMethods', path: '/Owner/PaymentMethods', icon: HiOutlineWallet },
            { key: 'plans', path: '/Owner/Plans', icon: HiOutlineRectangleStack },
            { key: 'subscriptions', path: '/Owner/Subscriptions', icon: HiOutlineCreditCard },
        ],
    },
    {
        key: 'content',
        items: [
            { key: 'files', path: '/Owner/Files', icon: HiOutlineDocument },
            { key: 'folders', path: '/Owner/Folders', icon: HiOutlineFolder },
            { key: 'shares', path: '/Owner/Shares', icon: HiOutlineLink },
            { key: 'channels', path: '/Owner/Channels', icon: HiOutlineTv },
        ],
    },
    {
        key: 'engagement',
        items: [
            { key: 'notifications', path: '/Owner/Notifications', icon: HiOutlineBell },
            { key: 'wheel', path: '/Owner/Wheel', icon: HiOutlineSparkles },
            { key: 'catalogs', path: '/Owner/Catalogs', icon: HiOutlinePhoto },
        ],
    },
    {
        key: 'platform',
        items: [
            { key: 'storage', path: '/Owner/Storage', icon: HiOutlineServerStack },
            { key: 'appConfig', path: '/Owner/AppConfig', icon: HiOutlineCog6Tooth },
            { key: 'legal', path: '/Owner/Legal', icon: HiOutlineScale },
            { key: 'zips', path: '/Owner/Zips', icon: HiOutlineArchiveBox },
            { key: 'ocr', path: '/Owner/Ocr', icon: HiOutlineDocumentMagnifyingGlass },
        ],
    },
];

const trim = (p) => (p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p);

export function isNavItemActive(item, pathname) {
    const current = trim(pathname);
    if (item.exact) return current === item.path;
    if (current === item.path || current.startsWith(`${item.path}/`)) return true;
    return Boolean(item.match?.some((prefix) => current.startsWith(prefix)));
}

// { group, item } for the current page, or null (e.g. /Owner/profile).
export function findActiveNav(pathname) {
    for (const group of ADMIN_NAV) {
        const item = group.items.find((it) => isNavItemActive(it, pathname));
        if (item) return { group, item };
    }
    return null;
}
