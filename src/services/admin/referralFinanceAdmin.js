import { api } from '../apiConfig';
import { adminQuery } from './adminApi';

const base = '/admin/referrals';

export default {
    alerts: () => adminQuery(api.get(`${base}/alerts`)),
    risk: () => adminQuery(api.get(`${base}/risk`)),
    updateRisk: (body) => adminQuery(api.put(`${base}/risk`, body)),
    commissions: (id, page) => adminQuery(api.get(`${base}/${encodeURIComponent(id)}/commissions`, { params: { page, limit: 20 } })),
    reconciliation: () => adminQuery(api.get(`${base}/reconciliation`)),
    operations: () => adminQuery(api.get(`${base}/operations`)),
};
