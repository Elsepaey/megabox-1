import { api } from '../apiConfig';
import { adminQuery, cleanParams } from './adminApi';

const base = '/admin/referrals';
export default {
    preview: (params) => adminQuery(api.get(`${base}/corrections/preview`, { params })),
    list: (params) => adminQuery(api.get(`${base}/corrections`, { params: cleanParams(params) })),
    create: (body) => adminQuery(api.post(`${base}/corrections`, body)),
    decide: (id, body) => adminQuery(api.post(`${base}/corrections/${encodeURIComponent(id)}/decision`, body)),
    history: async () => (await api.get(`${base}/reconciliation/history.csv`, { responseType: 'blob' })).data,
};
