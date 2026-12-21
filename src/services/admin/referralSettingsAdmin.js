import { api } from '../apiConfig';
import { adminQuery } from './adminApi';

const base = '/admin/referrals';

export default {
    getSettings: () => adminQuery(api.get(`${base}/settings`)),
    updateSettings: (body) => adminQuery(api.put(`${base}/settings`, body)),
    getHistory: () => adminQuery(api.get(`${base}/settings/history`)),
    getStaff: (id) => adminQuery(api.get(`${base}/staff/${encodeURIComponent(id)}`)),
    updateStaff: (id, body) => adminQuery(api.put(`${base}/staff/${encodeURIComponent(id)}`, body)),
};
