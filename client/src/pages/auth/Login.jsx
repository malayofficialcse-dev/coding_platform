import React, { useState, useContext } from "react";
import { AuthContext } from "../../contexts/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import AuthLayout from "./AuthLayout";
import OAuthButtons from "./OAuthButtons";
import { exchangeSupabaseSession, supabaseAuth } from "../../api/supabaseAuth";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [method, setMethod] = useState("password");
  const [otpChannel, setOtpChannel] = useState("email");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [mfaCode, setMfaCode] = useState("");
  const { login } = useContext(AuthContext);
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    
    if (!mfaChallenge && ((method !== "otp" || otpChannel === "email") && !email || (method === "otp" && otpChannel === "phone" && !phone) || (method === "password" && !password) || (method === "otp" && otpSent && !otp))) {
      const message = "Please fill in all fields";
      setErrorMessage(message);
      toast.error(message);
      return;
    }

    setLoading(true);
    try {
      if (method === "recover") {
        await supabaseAuth("recover", { email, redirectTo: `${window.location.origin}/reset-password` });
        toast.success("If the account exists, a password reset link has been sent.");
        return;
      }
      if (method === "otp" && !otpSent) {
        await supabaseAuth("otp", {
          ...(otpChannel === "phone" ? { phone } : { email }),
          createUser: false,
          redirectTo: `${window.location.origin}/oauth-callback`,
        });
        setOtpSent(true);
        toast.success("Check your email for a sign-in code or link.");
        return;
      }
      let session;
      if (mfaChallenge) {
        session = await supabaseAuth("mfa-verify", { factorId: mfaChallenge.factorId, challengeId: mfaChallenge.challengeId, code: mfaCode });
      } else {
        if (method === "otp") {
          session = await supabaseAuth("verify-otp", { ...(otpChannel === "phone" ? { phone, type: "sms" } : { email, type: "email" }), token: otp });
        } else {
          try {
            session = await supabaseAuth("password", { email, password });
          } catch (passwordError) {
            if (passwordError.response?.status !== 400) throw passwordError;
            session = await supabaseAuth("legacy-password", { email, password });
            toast.success("Your existing account was migrated to Supabase Auth.");
          }
        }
        if (session?.access_token) {
          const factorResult = await supabaseAuth("mfa-list", {}, session);
          const factor = (factorResult?.totp || []).find((item) => item.status === "verified") || (factorResult?.phone || []).find((item) => item.status === "verified");
          if (factor) {
            const challenge = await supabaseAuth("mfa-challenge", { factorId: factor.id }, session);
            setMfaChallenge({ factorId: factor.id, challengeId: challenge.id });
            toast.info("Enter your second factor code to finish signing in.");
            return;
          }
        }
      }
      if (!session?.access_token) throw new Error("No session was returned. Confirm your email if required, then sign in.");
      const res = await exchangeSupabaseSession(session);
      login(res.accessToken, res.user);
      toast.success("Login successful!");

      const role = res.user?.role;
      if (role === "super_admin") {
        nav("/admin/rbac");
      } else if (role === "admin") {
        nav("/admin");
      } else if (["exam_coordinator", "course_coordinator", "feed_coordinator"].includes(role)) {
        nav("/coordinator");
      } else {
        nav("/");
      }
    } catch (err) {
      const responseMessage = err.response?.data?.message || err.response?.data?.error;
      const message = /invalid credentials/i.test(responseMessage || "")
        ? "Incorrect email or password. Please try again."
        : responseMessage || "Login failed";
      setErrorMessage(message);
      toast.error(message);
      console.error("Login error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="cc-auth-form">
        <div className="cc-auth-form-header">
          <h2>{method === "recover" ? "Reset your password" : "Log in"}</h2>
          <p>{method === "recover" ? "Enter your email and we’ll send a reset link." : "Choose how you want to sign in."}</p>
        </div>

        <form onSubmit={submit}>
          {errorMessage && <div className="alert alert-danger" role="alert">{errorMessage}</div>}
          {!mfaChallenge && method !== "recover" && (
            <div className="cc-auth-methods" role="group" aria-label="Sign-in method">
              <button type="button" aria-pressed={method === "password"} onClick={() => { setMethod("password"); setOtpChannel("email"); setOtpSent(false); }}>Password</button>
              <button type="button" aria-pressed={method === "otp" && otpChannel === "email"} onClick={() => { setMethod("otp"); setOtpChannel("email"); setOtpSent(false); }}>Email code</button>
              <button type="button" aria-pressed={method === "otp" && otpChannel === "phone"} onClick={() => { setMethod("otp"); setOtpChannel("phone"); setOtpSent(false); }}>SMS code</button>
            </div>
          )}
          {method !== "otp" || otpChannel === "email" ? <div className="mb-3">
            <label className="form-label" htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              type="email"
              className="form-control"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrorMessage("");
              }}
              autoComplete="email"
              required
            />
          </div> : <div className="mb-3"><label className="form-label" htmlFor="login-phone">Phone number</label><input id="login-phone" type="tel" className="form-control" placeholder="+1 555 555 0100" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required /></div>}
          {mfaChallenge && <div className="mb-3"><label className="form-label" htmlFor="login-mfa">Authenticator or SMS code</label><input id="login-mfa" className="form-control" inputMode="numeric" autoComplete="one-time-code" value={mfaCode} onChange={(event) => setMfaCode(event.target.value)} required /></div>}
          {!mfaChallenge && method === "password" && <div className="mb-3">
            <div className="cc-auth-label-row">
              <label className="form-label" htmlFor="login-password">Password</label>
              <button type="button" className="cc-auth-link" onClick={() => { setMethod("recover"); setErrorMessage(""); }}>Forgot password?</button>
            </div>
            <input
              id="login-password"
              type="password"
              className="form-control"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrorMessage("");
              }}
              autoComplete="current-password"
              required
            />
          </div>}
          {!mfaChallenge && method === "otp" && otpSent && <div className="mb-3"><label className="form-label" htmlFor="login-otp">{otpChannel === "phone" ? "SMS" : "Email"} verification code</label><input id="login-otp" className="form-control" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value)} required /></div>}
          <button type="submit" className="btn cc-auth-submit w-100" disabled={loading}>
            {loading ? "Please wait..." : mfaChallenge ? "Verify second factor" : method === "recover" ? "Send reset link" : method === "otp" && !otpSent ? `Send ${otpChannel === "phone" ? "SMS" : "email"} code` : method === "otp" ? "Verify and sign in" : "Log in"}
          </button>
          {method === "recover" && (
            <button type="button" className="cc-auth-link tw:mt-4" onClick={() => setMethod("password")}>Back to log in</button>
          )}
        </form>

        <OAuthButtons actionText="Sign in" />

        <p className="cc-auth-switch">
          Don&apos;t have an account? <Link to="/signup">Create one</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
