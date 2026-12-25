import { useCallback, useEffect, useState } from "react";
import { getSupabaseSession, supabaseAuth } from "../api/supabaseAuth";
import "./MfaSettings.css";

export default function MfaSettings() {
  const [factors, setFactors] = useState([]);
  const [factorType, setFactorType] = useState("totp");
  const [phone, setPhone] = useState("");
  const [enrollment, setEnrollment] = useState(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const session = getSupabaseSession();

  const loadFactors = useCallback(async () => {
    if (!getSupabaseSession()?.access_token) {
      setFactors([]);
      setLoading(false);
      return;
    }
    try {
      const result = await supabaseAuth("mfa-list");
      setFactors(result?.all || result?.factors || []);
    } catch (error) {
      setMessage(error.response?.data?.error || "Could not load your MFA factors. Sign in again and retry.");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadFactors(); }, [loadFactors]);

  const enroll = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await supabaseAuth("mfa-enroll", {
        factorType,
        friendlyName: factorType === "totp" ? "Code Campus authenticator" : "Code Campus phone",
        ...(factorType === "phone" ? { phone } : {}),
      });
      const challenge = factorType === "phone"
        ? await supabaseAuth("mfa-challenge", { factorId: result.id })
        : null;
      setEnrollment({ ...result, challengeId: challenge?.id || null });
      setMessage(factorType === "phone"
        ? "We sent a code to your phone. Enter it below to enable the factor."
        : "Scan the QR code with an authenticator app, then enter its current code below.");
      setMessageType("info");
    } catch (error) {
      setMessage(error.response?.data?.error || "Could not start MFA setup.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  };

  const verify = async (event) => {
    event.preventDefault();
    if (!enrollment?.id || !code.trim()) return;
    setBusy(true);
    try {
      const challenge = enrollment.challengeId
        ? { id: enrollment.challengeId }
        : await supabaseAuth("mfa-challenge", { factorId: enrollment.id });
      await supabaseAuth("mfa-verify", {
        factorId: enrollment.id,
        challengeId: challenge.id,
        code: code.trim(),
      });
      setEnrollment(null);
      setCode("");
      setMessage("Two-factor authentication is enabled for your account.");
      setMessageType("success");
      await loadFactors();
    } catch (error) {
      setMessage(error.response?.data?.error || "That verification code was not accepted.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (factorId) => {
    setBusy(true);
    try {
      await supabaseAuth("mfa-unenroll", { factorId });
      setMessage("Two-factor method removed.");
      setMessageType("success");
      await loadFactors();
    } catch (error) {
      setMessage(error.response?.data?.error || "Could not remove this factor.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  };

  const verifiedFactors = factors.filter((factor) => factor.status === "verified");

  return (
    <div className="cc-mfa-settings">
      <div className="cc-mfa-summary">
        <strong>{verifiedFactors.length ? "Two-factor authentication is on" : "Two-factor authentication is off"}</strong>
        <span>{verifiedFactors.length
          ? `${verifiedFactors.length} verified method${verifiedFactors.length === 1 ? "" : "s"}`
          : "Add an authenticator app or phone as a second sign-in step."}</span>
      </div>

      {!session?.access_token && <p className="cc-mfa-note" role="status">Sign in with your Supabase account to manage MFA.</p>}
      {message && <div className={`cc-mfa-message is-${messageType}`} role={messageType === "error" ? "alert" : "status"}>{message}</div>}
      {loading ? <p className="cc-mfa-note">Loading security methods…</p> : (
        <>
          {factors.map((factor) => (
            <div className="cc-mfa-factor" key={factor.id}>
              <div><strong>{factor.friendly_name || (factor.factor_type === "totp" ? "Authenticator app" : "Phone")}</strong><span>{factor.factor_type?.toUpperCase()} · {factor.status || "pending"}</span></div>
              <button type="button" className="cc-mfa-remove" disabled={busy} onClick={() => remove(factor.id)}>Remove</button>
            </div>
          ))}

          {!enrollment ? (
            <form className="cc-mfa-form" onSubmit={enroll}>
              <label>Second-factor method
                <select value={factorType} onChange={(event) => setFactorType(event.target.value)} disabled={busy || !session?.access_token}>
                  <option value="totp">Authenticator app</option>
                  <option value="phone">SMS phone</option>
                </select>
              </label>
              {factorType === "phone" && <label>Phone number
                <input type="tel" autoComplete="tel" placeholder="+1 555 555 0100" value={phone} onChange={(event) => setPhone(event.target.value)} disabled={busy || !session?.access_token} />
              </label>}
              <button className="cc-mfa-primary" type="submit" disabled={busy || !session?.access_token || (factorType === "phone" && !phone.trim())}>
                {busy ? "Please wait…" : factorType === "phone" ? "Send setup code" : "Set up authenticator"}
              </button>
            </form>
          ) : (
            <form className="cc-mfa-form" onSubmit={verify}>
              {enrollment.totp?.qr_code && <div className="cc-mfa-qr"><img src={enrollment.totp.qr_code} alt="Authenticator setup QR code" /><span>Manual key: {enrollment.totp.secret}</span></div>}
              <label>{factorType === "phone" ? "SMS code" : "Authenticator code"}
                <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} disabled={busy} />
              </label>
              <div className="cc-mfa-actions">
                <button className="cc-mfa-primary" type="submit" disabled={busy || !code.trim()}>{busy ? "Verifying…" : "Verify and enable"}</button>
                <button type="button" className="cc-mfa-secondary" disabled={busy} onClick={() => { setEnrollment(null); setCode(""); setMessage(""); }}>Cancel setup</button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
