const storageKey = 'referralDeviceId';
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function referralDeviceHeader(referralCode) {
    if (!referralCode) return {};
    try {
        let id = localStorage.getItem(storageKey);
        if (!uuidV4.test(id || '')) {
            if (!globalThis.crypto?.getRandomValues) return {};
            const bytes = new Uint8Array(16);
            globalThis.crypto.getRandomValues(bytes);
            bytes[6] = (bytes[6] & 15) | 64;
            bytes[8] = (bytes[8] & 63) | 128;
            const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
            id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
            localStorage.setItem(storageKey, id);
        }
        return { 'X-Referral-Device-Id': id };
    } catch {
        return {};
    }
}
