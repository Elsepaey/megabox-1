import { api } from '../apiConfig';
import { adminQuery, adminMutation, cleanParams } from './adminApi';

const referralsAdmin = {
    access: () => adminQuery(api.get('/admin/referrals/access')),
    list: (params) => adminQuery(api.get('/admin/referrals', { params: cleanParams(params) })),
    action: (id, body) => adminMutation(api.post(`/admin/referrals/${id}/actions`, body)),
    history: (id) => adminQuery(api.get(`/admin/referrals/${id}/history`)),
    audit: params => adminQuery(api.get('/admin/referrals/audit', { params: cleanParams(params) })),
    trace: (id, page) => adminQuery(api.get(`/admin/referrals/trace/${id}`, { params: { page, limit: 20 } })),
    exports: (params) => adminQuery(api.get('/admin/referrals/exports', { params: cleanParams(params) })),
    createExport: (body) => adminMutation(api.post('/admin/referrals/exports', body)),
    downloadExport: (id) => api.get(`/admin/referrals/exports/${id}/download`, { responseType: 'blob' }),
};

export default referralsAdmin;
