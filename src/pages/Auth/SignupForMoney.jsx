import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Loading from '../../components/Loading/Loading';
import { useLanguage } from '../../context/LanguageContext';
import { authService } from '../../services/api';
import Signup from './Signup';

const storageKey = 'pendingPromoterInvite';
const lifetime = 7 * 24 * 60 * 60 * 1000;

function pendingInvite() {
    const saved = sessionStorage.getItem(storageKey);
    if (!saved) return null;
    const [code, deadline] = saved.split(':');
    if (Number(deadline) > Date.now()) return code;
    sessionStorage.removeItem(storageKey);
    return null;
}

export default function SignupForMoney({ onLogin, onConfirmMail, loading, error, refCode }) {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [invite, setInvite] = useState(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        const check = async () => {
            const saved = pendingInvite();
            const candidates = [...new Set([saved, refCode].filter(code => code != null))];
            for (const code of candidates) {
                const { valid } = await authService.resolveReferral(code);
                if (!active) return;
                if (valid) {
                    if (code !== saved) sessionStorage.setItem(storageKey, `${code}:${Date.now() + lifetime}`);
                    setInvite({ code });
                    return;
                }
            }
            if (active) setInvite(candidates.length ? { error: 'auth.invalidInvite' } : { code: null });
        };
        check().catch(() => { if (active) setInvite({ error: 'auth.inviteCheckFailed' }); });
        return () => { active = false; };
    }, [refCode, attempt]);

    const retry = () => {
        setInvite(null);
        setAttempt(value => value + 1);
    };
    const decline = () => {
        sessionStorage.removeItem(storageKey);
        setInvite({ code: null });
        navigate('/signup', { replace: true });
    };
    const submit = async values => {
        const success = await onConfirmMail({ ...values, referralCode: invite.code });
        if (!success && invite.code) setAttempt(value => value + 1);
    };

    if (!invite) return <Loading />;
    if (invite.error) {
        return (
            <div className="auth-container">
                <div className="auth-card">
                    <div className="auth-error mb-4" role="alert">{t(invite.error)}</div>
                    <div className="auth-buttons-group">
                        <button type="button" className="auth-btn auth-btn-primary" onClick={retry}>{t('auth.retryInvite')}</button>
                        <button type="button" className="auth-btn auth-btn-primary" onClick={decline}>{t('auth.continueWithoutInvite')}</button>
                    </div>
                </div>
            </div>
        );
    }
    return <Signup onLogin={onLogin} onConfirmMail={submit} loading={loading} error={error} referralCode={invite.code} />;
}
