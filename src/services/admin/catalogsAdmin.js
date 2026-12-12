import { api } from '../apiConfig';
import { adminMutation, adminQuery, cleanParams } from './adminApi';

const MULTIPART_CONFIG = {
    headers: {
        'Content-Type': 'multipart/form-data',
    },
};

export const catalogsAdmin = {
    listChannelIcons(params) {
        return adminQuery(api.get('/admin/channel-icons', { params: cleanParams(params) }));
    },

    updateChannelIcon(id, payload, fallback) {
        return adminMutation(api.patch(`/admin/channel-icons/${encodeURIComponent(id)}`, payload), fallback);
    },

    uploadChannelIcon(formData, fallback) {
        return adminMutation(api.post('/channel-icons', formData, MULTIPART_CONFIG), fallback);
    },

    deleteChannelIcon(id, fallback) {
        return adminMutation(api.delete(`/channel-icons/${encodeURIComponent(id)}`), fallback);
    },
};
