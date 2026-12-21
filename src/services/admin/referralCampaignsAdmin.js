import { api } from '../apiConfig';
import { adminQuery } from './adminApi';

const base = '/admin/referrals/campaigns';
export default {
    list: () => adminQuery(api.get(base)),
    history: id => adminQuery(api.get(`${base}/${encodeURIComponent(id)}/history`)),
    preview: (id, body) => adminQuery(api.post(`${base}/${encodeURIComponent(id)}/preview`, body)),
    publish: (id, body) => adminQuery(api.put(`${base}/${encodeURIComponent(id)}`, body)),
};
