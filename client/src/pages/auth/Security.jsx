import { useEffect, useState } from "react";
import AuthLayout from "./AuthLayout";
import { getSupabaseSession, supabaseAuth } from "../../api/supabaseAuth";

export default function Security() {
  const [factors, setFactors] = useState([]);
  const [enrollment, setEnrollment] = useState(null);
  const [factorType, setFactorType] = useState("totp");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const loadFactors = async () => {
    const result = await supabaseAuth("mfa-list");
    setFactors(result?.all || result?.factors || []);
  };
  useEffect(() => { loadFactors().catch((error) => setMessage(error.response?.data?.error || "Sign in again to manage MFA.")); }, []);

  const enroll = async () => {
    setBusy(true);
    try {
      const result = await supabaseAuth("mfa-enroll", {
        factorType,
        friendlyName: factorType === "totp" ? "Code Campus authenticator" : "Code Campus phone",
        ...(factorType === "phone" ? { phone } : {}),
      });
      const challenge = factorType === "phone" ? await supabaseAuth("mfa-challenge", { factorId: result.id }) : null;
      setEnrollment(challenge ? { ...result, challengeId: challenge.id } : result);
      setMessage(factorType === "phone" ? "Enter the SMS code sent to your phone." : "Scan the QR code with an authenticator app, then enter its code.");
    } catch (error) { setMessage(error.response?.data?.error || "Could not enroll MFA."); }
    finally { setBusy(false); }
  };

  const verify = async () => {
    if (!enrollment?.id || !code) return;
    setBusy(true);
    try {
      const factorId = enrollment.id;
      const challengeId = enrollment.challengeId || (await supabaseAuth("mfa-challenge", { factorId })).id;
      await supabaseAuth("mfa-verify", { factorId, challengeId, code });
      setEnrollment(null); setCode(""); setMessage("Multi-factor authentication is enabled."); await loadFactors();
    } catch (error) { setMessage(error.response?.data?.error || "That verification code was not accepted."); }
    finally { setBusy(false); }
  };

  const remove = async (factorId) => {
    setBusy(true);
    try { await supabaseAuth("mfa-unenroll", { factorId }); await loadFactors(); setMessage("MFA factor removed."); }
    catch (error) { setMessage(error.response?.data?.error || "Could not remove this factor."); }
    finally { setBusy(false); }
  };

  const session = getSupabaseSession();
  return <AuthLayout><div className="cc-auth-form">
    <div className="cc-auth-form-header"><p className="cc-auth-eyebrow">ACCOUNT SECURITY</p><h2>Multi-factor authentication</h2><p>Add an authenticator app or phone as a second step when Supabase MFA is enabled for your project.</p></div>
    {!session && <div className="alert alert-warning">Supabase session is not available. Sign out and sign in again before managing MFA.</div>}
    {message && <div className="alert alert-info" role="status">{message}</div>}
    <div className="mb-3">{factors.map((factor) => <div className="d-flex justify-content-between align-items-center border rounded p-3 mb-2" key={factor.id}><span>{factor.friendly_name || factor.factor_type} · {factor.status}</span><button className="btn btn-outline-danger btn-sm" disabled={busy} onClick={() => remove(factor.id)}>Remove</button></div>)}</div>
    {!enrollment && <><label className="form-label" htmlFor="mfa-type">Factor type</label><select id="mfa-type" className="form-select mb-3" value={factorType} onChange={(event) => setFactorType(event.target.value)}><option value="totp">Authenticator app</option><option value="phone">SMS phone</option></select>{factorType === "phone" && <input className="form-control mb-3" type="tel" autoComplete="tel" placeholder="+1 555 555 0100" value={phone} onChange={(event) => setPhone(event.target.value)} />}<button className="btn cc-auth-submit w-100" disabled={busy || !session || (factorType === "phone" && !phone)} onClick={enroll}>Enroll factor</button></>}
    {enrollment && <>{enrollment.totp?.qr_code && <div className="text-center my-3"><img src={enrollment.totp.qr_code} alt="Authenticator setup QR code" style={{ maxWidth: 220 }} /><p className="small text-break">Manual key: {enrollment.totp.secret}</p></div>}<label className="form-label" htmlFor="mfa-code">Verification code</label><input id="mfa-code" className="form-control mb-3" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} /><button className="btn cc-auth-submit w-100" disabled={busy || !code} onClick={verify}>Verify and enable</button></>}
  </div></AuthLayout>;
}
