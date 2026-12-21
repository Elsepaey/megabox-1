import { api } from './apiConfig';

export const promoterReferralService = {
    summary: async () => (await api.get('/promoter/referrals/summary')).data,
    list: async ({ status, q, page, limit = 20 }) => (await api.get('/promoter/referrals', {
        params: { ...(status && { status }), ...(q && { q }), page, limit },
    })).data,
    detail: async (id) => (await api.get(`/promoter/referrals/${encodeURIComponent(id)}`)).data,
    movements: async (id, page, limit = 20) => (await api.get(`/promoter/referrals/${encodeURIComponent(id)}/movements`, {
        params: { page, limit },
    })).data,
};
