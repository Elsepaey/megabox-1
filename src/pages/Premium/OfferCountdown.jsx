import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';

const pad = (value) => String(value).padStart(2, '0');

// Counts down to the real end of the offer, then calls onEnd once so the
// page can load the regular price.
export default function OfferCountdown({ endsAt, onEnd }) {
    const { t } = useLanguage();
    const end = new Date(endsAt).getTime();
    const [left, setLeft] = useState(() => end - Date.now());
    const onEndRef = useRef(onEnd);

    useEffect(() => {
        onEndRef.current = onEnd;
    });

    useEffect(() => {
        const timer = setInterval(() => {
            const next = end - Date.now();
            setLeft(next);
            if (next <= 0) {
                clearInterval(timer);
                onEndRef.current?.();
            }
        }, 1000);
        return () => clearInterval(timer);
    }, [end]);

    if (!(left > 0)) return null;
    const seconds = Math.floor(left / 1000);
    const days = Math.floor(seconds / 86400);
    const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
        .map(pad)
        .join(':');

    return (
        <div className="premium-page__plan-countdown">
            {t('premium.offerEndsIn')}{' '}
            <strong dir="ltr">{days > 0 ? `${days}d ${clock}` : clock}</strong>
        </div>
    );
}
