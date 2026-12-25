# Supabase Auth setup

The auth service delegates identity and credential checks to Supabase Auth, then exchanges a verified Supabase access token for the existing Code Campus API session. Normal sign-in requests use the publishable key. The server secret key is used only by the legacy-password migration endpoint and stays on the server.

## Environment

Configure these in the auth service environment (local development: `microservice backend/auth-service/.env`):

```env
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<publishable-key>
SUPABASE_SECRET_KEY=<server-secret-key>
```

The service also needs its existing `JWT_SECRET`, database, and cookie settings. Do not put the Supabase secret key in any `VITE_*` variable or client environment file. `SUPABASE_JWKS_URL` is not currently needed because the service verifies access tokens through Supabase Auth's `/user` endpoint.

## Existing local accounts

Legacy account passwords are bcrypt hashes and cannot be copied to Supabase as passwords. When a user signs in with a password that Supabase rejects, the auth service checks that password against the existing local hash. If it matches, the server uses the Supabase Admin API to create the Supabase account or update its password, then signs the user in normally. This is a one-time, just-in-time migration per account. Password changes and reset flows keep the local compatibility hash synchronized afterward. Keep `SUPABASE_SECRET_KEY` configured on the auth service for this migration path.

## Supabase dashboard

1. In **Authentication → URL Configuration**, set the Site URL to the deployed client and add the client callback URLs to the redirect allow list. For local Vite development, add `http://localhost:5173/oauth-callback` and `http://localhost:5173/reset-password`; use the same port the client is actually running on. Supabase falls back to the Site URL when a requested redirect is not allow-listed, so a stale `localhost:3000` Site URL can send email links to a port where this client is not running.
2. Enable email/password and email OTP in **Authentication → Providers → Email**. Choose whether email confirmation is required. To send a numeric email OTP instead of a magic link, edit **Authentication → Email Templates → Magic Link** so its body includes `{{ .Token }}` (for example, `Your Code Campus sign-in code is {{ .Token }}`) and remove the `{{ .ConfirmationURL }}` link. The app accepts either the numeric code or a clicked link; the link returns through `/oauth-callback`. You can use the same `{{ .Token }}` pattern in the **Reset Password** email template; the reset page accepts either its code or link.
3. Configure SMTP under **Project Settings → Authentication → SMTP Settings** for production delivery. The existing `SMTP_*` variables are only useful if a project email sender is implemented; Supabase Auth sends these messages using Supabase's configured SMTP service.
4. Enable Google and GitHub providers and enter each provider's OAuth client ID and secret in Supabase. Set the provider callback URL to the Supabase callback shown in its provider settings. OAuth redirects back to `/oauth-callback` on the client.
5. To use SMS OTP or phone MFA, enable the phone provider and configure an SMS provider in Supabase. SMS delivery may incur provider charges.
6. Enable TOTP and/or phone MFA under **Authentication → Multi-Factor Authentication**. Users can enroll and remove factors at `/account/security`; verified factors are challenged during password and OTP sign-in. The server also requires an `aal2` Supabase token before creating a Code Campus session for users with a verified factor.

If a reset email says its link expired, request a fresh reset email and use the newest link once. Some email security scanners or link-tracking services can consume single-use links before a person opens them; Supabase recommends disabling email link tracking for custom SMTP and documents this limitation in its [production checklist](https://supabase.com/docs/guides/deployment/going-into-prod).

## Auth endpoints

The client calls `POST /v1/auth/supabase` for `signup`, `password`, `otp`, `verify-otp`, `resend`, `recover`, `update-password`, `update-user`, `refresh`, `logout`, `oauth`, and MFA actions (`mfa-list`, `mfa-enroll`, `mfa-challenge`, `mfa-verify`, `mfa-unenroll`). After any sign-in that returns an access token, it calls `POST /v1/auth/supabase/exchange`; the exchange endpoint verifies the token with Supabase and creates the Code Campus refresh-cookie session.

The current UI includes password sign-in, email/SMS OTP, email/password signup, password recovery/update, Google/GitHub OAuth, and TOTP/SMS MFA enrollment and verification. The service proxy also supports refresh, logout, user attribute updates, factor listing, and factor removal.
