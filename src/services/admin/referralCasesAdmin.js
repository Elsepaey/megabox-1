import { api } from '../apiConfig';
import { adminQuery } from './adminApi';

const base = '/admin/referrals/cases';
export default {
    list: params => adminQuery(api.get(base, { params })),
    update: (id, body) => adminQuery(api.put(`${base}/${encodeURIComponent(id)}`, body)),
};
