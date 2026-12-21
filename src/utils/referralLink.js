export function referralLink(value) {
    if (!value) return '';
    return new URL(value, window.location.origin).href;
}
