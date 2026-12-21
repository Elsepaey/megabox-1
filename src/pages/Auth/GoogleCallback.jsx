import React, { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { jwtDecode } from 'jwt-decode';
import { ToastOptions } from '../../helpers/ToastOptions';
import { authService } from '../../services/api';
import { privacyTermsService } from '../../services/privacyTermsService';
import { useAuth } from '../../context/AuthContext';
import Loading from '../../components/Loading/Loading';

function resolveRedirectPath(data) {
    let role = data?.user?.role;
    if (!role && data?.accessToken) {
        try {
            role = jwtDecode(data.accessToken)?.role;
        } catch {
            role = null;
        }
    }
    if (role === 'Owner' || role === 'Admin') {
        return '/Owner';
    }
    return '/dashboard';
}

const GoogleCallback = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { persistAuthSuccess } = useAuth();
    const hasProcessedRef = useRef(false);

    useEffect(() => {
        if (hasProcessedRef.current) return;
        hasProcessedRef.current = true;

        const handleOAuthCallback = async () => {
            let accessToken = searchParams.get('access_token');
            let error = searchParams.get('error');

            if (!accessToken && !error && window.location.hash) {
                const hashParams = new URLSearchParams(window.location.hash.substring(1));
                accessToken = hashParams.get('access_token');
                error = hashParams.get('error');
            }

            if (!accessToken && !error) {
                const urlParams = new URLSearchParams(window.location.search);
                const urlHash = new URLSearchParams(window.location.hash.substring(1));
                accessToken = urlParams.get('access_token') || urlHash.get('access_token');
                error = urlParams.get('error') || urlHash.get('error');
            }

            const hashParams = new URLSearchParams(window.location.hash.substring(1));
            const state = searchParams.get('state') || hashParams.get('state');
            let flow = null;
            try {
                flow = JSON.parse(sessionStorage.getItem('googleOAuthFlow'));
            } catch {
                // An unreadable flow cannot be associated with an invitation.
            }
            sessionStorage.removeItem('googleOAuthFlow');

            // Clean up OAuth token/error from URL before redirecting
            window.history.replaceState({}, document.title, '/auth/callback');

            const returnPath = flow?.referralCode
                ? `/register?ref=${encodeURIComponent(flow.referralCode)}`
                : '/login';
            if (!flow?.state || flow.state !== state || !(flow.expiresAt > Date.now())) {
                toast.error('Google sign-in session expired. Please try again.', ToastOptions('error'));
                navigate(returnPath, { replace: true });
                return;
            }

            if (accessToken) {
                try {
                    let privacyPolicyVersion = flow.privacyPolicyVersion;
                    if (!flow.signup) {
                        try {
                            const policyRes = await privacyTermsService.getPrivacyPolicy();
                            privacyPolicyVersion = policyRes?.policy?.version;
                        } catch {
                            // The API still enforces any active policy when no version is sent.
                        }
                    }

                    const data = await authService.loginWithGmail(
                        accessToken,
                        privacyPolicyVersion,
                        flow.referralCode,
                    );

                    if (data?.accessToken) {
                        await persistAuthSuccess(data);
                        toast.success(
                            data?.message || 'Successfully logged in with Google!',
                            ToastOptions('success'),
                        );
                        navigate(resolveRedirectPath(data), { replace: true });
                    } else {
                        toast.error(
                            data?.message || 'Failed to login with Google. Please try again.',
                            ToastOptions('error'),
                        );
                        navigate(returnPath, { replace: true });
                    }
                } catch (err) {
                    toast.error(
                        err?.message || 'An error occurred during Google login. Please try again.',
                        ToastOptions('error'),
                    );
                    navigate(returnPath, { replace: true });
                }
            } else if (error) {
                if (error === 'redirect_uri_mismatch') {
                    toast.error(
                        'OAuth configuration error. Please check Google Cloud Console settings. Make sure the redirect URI is configured correctly.',
                        ToastOptions('error'),
                    );
                } else {
                    toast.error('Google Login Failed: ' + error, ToastOptions('error'));
                }
                navigate(returnPath, { replace: true });
            } else {
                navigate(returnPath, { replace: true });
            }
        };

        handleOAuthCallback();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div
            style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '100vh',
            }}
        >
            <Loading />
        </div>
    );
};

export default GoogleCallback;
