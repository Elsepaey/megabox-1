import React, { useState } from 'react';
import './Auth.scss';
import GoogleIcon from './GoogleIcon';

// Google OAuth Client ID - can be moved to environment variable
// Web application client ID (correctly configured)
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '1082114024710-eo75s79apnd26k7rcn3hf06isfribr2j.apps.googleusercontent.com';

const GoogleLoginButton = ({ SignUp, referralCode = null, disabled = false, privacyPolicyVersion }) => {
    const [isProcessing, setIsProcessing] = useState(false);

    // Direct Google OAuth redirect - no library needed
    // OAuth callback handling is done in GoogleCallback component

    const handleGoogleLogin = () => {
        setIsProcessing(true);
        
        // Use a fixed redirect URI that matches Google Cloud Console configuration
        // This should be: https://your-vercel-app.vercel.app/auth/callback
        const redirectUri = window.location.origin + '/auth/callback';
        const scope = 'openid email profile';
        const responseType = 'token';
        const state = crypto.randomUUID();
        sessionStorage.setItem('googleOAuthFlow', JSON.stringify({
            state,
            expiresAt: Date.now() + 15 * 60_000,
            signup: !!SignUp,
            privacyPolicyVersion,
            referralCode: SignUp ? referralCode : null,
        }));

        const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
            `client_id=${encodeURIComponent(GOOGLE_CLIENT_ID)}&` +
            `redirect_uri=${encodeURIComponent(redirectUri)}&` +
            `response_type=${responseType}&` +
            `scope=${encodeURIComponent(scope)}&` +
            `state=${encodeURIComponent(state)}&` +
            `include_granted_scopes=true`;

        // Redirect to Google
        window.location.href = googleAuthUrl;
    };

    return (
        <button
            type="button"
            className="auth-btn auth-btn-primary auth-btn-primary-google"
            onClick={handleGoogleLogin}
            disabled={isProcessing || disabled}
        >
            <GoogleIcon />
            {isProcessing ? "Processing..." : (SignUp ? "Sign up" : "Sign in") + " with Google"}
        </button>
    );
};

export default GoogleLoginButton;