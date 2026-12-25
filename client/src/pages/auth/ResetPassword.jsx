import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "./AuthLayout";
import { setSupabaseSession, supabaseAuth } from "../../api/supabaseAuth";

const fragmentSession = () => {
  const values = new URLSearchParams(window.location.hash.slice(1));
  const token = values.get("access_token");
  if (!token || values.get("type") !== "recovery") return null;
  const expiresIn = Number(values.get("expires_in")) || 3600;
  return {
    access_token: token,
    refresh_token: values.get("refresh_token"),
    token_type: "bearer",
    expires_in: expiresIn,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
  };
};

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [email, setEmail] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [session, setSession] = useState(null);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(true);
  const [linkSent, setLinkSent] = useState(false);

  useEffect(() => {
    let active = true;
    const finishRecovery = async () => {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const query = new URLSearchParams(window.location.search);
      const error = hash.get("error_description") || hash.get("error_code") || query.get("error_description") || query.get("error");
      const tokenHash = query.get("token_hash");
      const type = query.get("type");
      const fromHash = fragmentSession();
      window.history.replaceState({}, document.title, window.location.pathname);

      if (error) {
        if (active) setMessage("That reset link has expired or was already used. Request a new link and open it once.");
        return;
      }
      if (fromHash) {
        setSupabaseSession(fromHash);
        if (active) setSession(fromHash);
        return;
      }
      if (tokenHash && type === "recovery") {
        try {
          const recovered = await supabaseAuth("verify-otp", { tokenHash, type: "recovery" }, null);
          if (!recovered?.access_token) throw new Error("Recovery verification did not return a session.");
          if (active) setSession(recovered);
        } catch (verifyError) {
          if (active) setMessage(verifyError.response?.data?.error || "That reset link has expired or was already used. Request a new link.");
        }
        return;
      }
      if (active) setMessage("Open the latest password reset link from your email, or request a new one.");
    };
    finishRecovery().finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (password.length < 8 || password !== confirm) {
      setMessage("Use at least 8 characters and make both passwords match.");
      return;
    }
    setBusy(true);
    try {
      await supabaseAuth("update-password", { password }, session);
      await supabaseAuth("sync-local-password", { password }, session);
      setDone(true);
      setMessage("Password updated. You can now sign in with it.");
    } catch (error) {
      setMessage(error.response?.data?.error || "This reset link is invalid or expired. Request another one from the sign-in page.");
    } finally {
      setBusy(false);
    }
  };

  const requestNewLink = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await supabaseAuth("recover", { email, redirectTo: `${window.location.origin}/reset-password` }, null);
      setLinkSent(true);
      setMessage("If that account exists, a fresh reset email has been sent. Open its link, or enter the code if your Recovery email template sends one.");
    } catch (error) {
      setMessage(error.response?.data?.error || "Could not send a reset link. Try again in a moment.");
    } finally { setBusy(false); }
  };

  const verifyRecoveryCode = async () => {
    setBusy(true);
    try {
      const recovered = await supabaseAuth("verify-otp", { email, token: recoveryCode, type: "recovery" }, null);
      if (!recovered?.access_token) throw new Error("Recovery verification did not return a session.");
      setSession(recovered);
      setMessage("Email verified. Choose your new password.");
    } catch (error) {
      setMessage(error.response?.data?.error || "That reset code is invalid or expired. Request a fresh reset email.");
    } finally { setBusy(false); }
  };

  return <AuthLayout><div className="cc-auth-form">
    <div className="cc-auth-form-header"><p className="cc-auth-eyebrow">ACCOUNT SECURITY</p><h2>Set a new password</h2><p>Choose a password with at least 8 characters.</p></div>
    {message && <div className={`alert ${done ? "alert-success" : "alert-info"}`} role="status">{message}</div>}
    {busy && !session && !done ? <p>Verifying your reset link…</p> : done ? <Link to="/login">Continue to sign in</Link> : session ? <form onSubmit={submit}>
      <label className="form-label" htmlFor="reset-password">New password</label>
      <input id="reset-password" className="form-control mb-3" type="password" minLength="8" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
      <label className="form-label" htmlFor="reset-confirm">Confirm password</label>
      <input id="reset-confirm" className="form-control mb-3" type="password" minLength="8" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required />
      <button className="btn cc-auth-submit w-100" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
    </form> : <form onSubmit={requestNewLink}>
      <p>That link is expired or already used. Enter your email to request a fresh one.</p>
      <label className="form-label" htmlFor="reset-email">Email address</label>
      <input id="reset-email" className="form-control mb-3" type="email" autoComplete="email" value={email} onChange={(event) => { setEmail(event.target.value); setLinkSent(false); }} required />
      <button className="btn cc-auth-submit w-100" disabled={busy || linkSent}>{busy ? "Sending…" : linkSent ? "Reset link sent" : "Send a new reset link"}</button>
      {linkSent && <><label className="form-label mt-3" htmlFor="reset-code">Or enter the recovery email code</label><input id="reset-code" className="form-control mb-3" inputMode="numeric" autoComplete="one-time-code" value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} /><button type="button" className="btn btn-outline-primary w-100" disabled={busy || !recoveryCode} onClick={verifyRecoveryCode}>{busy ? "Verifying…" : "Verify recovery code"}</button></>}
      <p className="mt-3"><Link to="/login">Back to sign in</Link></p>
    </form>}
  </div></AuthLayout>;
}
