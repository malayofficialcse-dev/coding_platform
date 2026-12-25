import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { createSession, DEFAULT_PERMISSIONS } from "./auth.controller.js";

const supabaseConfig = () => {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase Auth requires SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.");
  return { url, key };
};

const supabaseRequest = async (path, { method = "POST", body, accessToken } = {}) => {
  const { url, key } = supabaseConfig();
  const response = await fetch(`${url}/auth/v1${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${accessToken || key}`,
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
};

const supabaseAdminRequest = async (path, { method = "GET", body } = {}) => {
  const { url } = supabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is required to migrate legacy passwords.");
  const response = await fetch(`${url}/auth/v1/admin${path}`, {
    method,
    headers: { apikey: secret, Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
};

const findSupabaseUserByEmail = async (email) => {
  for (let page = 1; page <= 1000; page += 1) {
    const result = await supabaseAdminRequest(`/users?page=${page}&per_page=1000`);
    if (!result.ok) throw new Error("Supabase Admin API could not list users for password migration.");
    const users = result.data?.users || [];
    const match = users.find((candidate) => candidate.email?.toLowerCase() === email);
    if (match) return match;
    if (users.length < 1000) return null;
  }
  throw new Error("Supabase user search exceeded its safety limit.");
};

const migrateLegacyPassword = async (email, password, user) => {
  const existing = await findSupabaseUserByEmail(email);
  const attributes = {
    email,
    password,
    email_confirm: true,
    user_metadata: { name: user.name, college: user.college || "", degree: user.degree || "" },
  };
  const adminResult = existing
    ? await supabaseAdminRequest(`/users/${encodeURIComponent(existing.id)}`, { method: "PUT", body: attributes })
    : await supabaseAdminRequest("/users", { method: "POST", body: attributes });
  if (!adminResult.ok) throw new Error("Supabase could not create or update the migrated account.");
  return supabaseRequest("/token?grant_type=password", { body: { email, password } });
};

const sendSupabaseError = (res, result, action = "unknown") => {
  const message = result.data?.msg || result.data?.message || result.data?.error_description || result.data?.error;
  console.warn(`[Supabase Auth] action=${action} status=${result.status} code=${result.data?.error_code || result.data?.code || "none"}`);
  return res.status(result.status).json({
    error: message || `Supabase Auth action '${action}' failed (HTTP ${result.status}).`,
    code: result.data?.error_code || result.data?.code,
  });
};

export const supabaseAuthRequest = async (req, res) => {
  try {
    const { action, ...input } = req.body || {};
    let result;
    switch (action) {
      case "signup":
        if (!input.email || !input.password) return res.status(400).json({ error: "Email and password are required." });
        result = await supabaseRequest(`/signup${input.redirectTo ? `?redirect_to=${encodeURIComponent(input.redirectTo)}` : ""}`, { body: { email: input.email, password: input.password, data: { name: input.name, ...input.data } } });
        break;
      case "password":
        if (!input.email || !input.password) return res.status(400).json({ error: "Email and password are required." });
        result = await supabaseRequest("/token?grant_type=password", { body: { email: input.email, password: input.password } });
        break;
      case "legacy-password": {
        if (typeof input.email !== "string" || typeof input.password !== "string" || !input.email || !input.password) {
          return res.status(400).json({ error: "Email and password are required." });
        }
        const email = input.email.toLowerCase().trim();
        const user = await User.findOne({ where: { email } });
        if (!user || user.isActive === false || typeof user.password !== "string" || !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(user.password) || !(await bcrypt.compare(input.password, user.password))) {
          return res.status(400).json({ error: "Invalid email or password." });
        }
        result = await migrateLegacyPassword(email, input.password, user);
        break;
      }
      case "otp":
        if (!input.email && !input.phone) return res.status(400).json({ error: "Email or phone is required." });
        result = await supabaseRequest(`/otp${input.redirectTo ? `?redirect_to=${encodeURIComponent(input.redirectTo)}` : ""}`, { body: { email: input.email, phone: input.phone, create_user: Boolean(input.createUser), options: { should_create_user: Boolean(input.createUser) } } });
        break;
      case "verify-otp":
        if (!(input.token || input.tokenHash) || (!input.tokenHash && !input.email && !input.phone)) return res.status(400).json({ error: "A destination and OTP token are required." });
        result = await supabaseRequest("/verify", { body: { type: input.type || "email", email: input.email, phone: input.phone, ...(input.tokenHash ? { token_hash: input.tokenHash } : { token: input.token }) } });
        break;
      case "resend":
        result = await supabaseRequest("/resend", { body: { type: input.type || "signup", email: input.email, phone: input.phone } });
        break;
      case "recover":
        if (!input.email) return res.status(400).json({ error: "Email is required." });
        result = await supabaseRequest(`/recover${input.redirectTo ? `?redirect_to=${encodeURIComponent(input.redirectTo)}` : ""}`, { body: { email: input.email } });
        break;
      case "update-password":
      case "update-user": {
        const accessToken = req.get("Authorization")?.replace(/^Bearer\s+/i, "");
        if (!accessToken) return res.status(401).json({ error: "A Supabase access token is required." });
        const attributes = action === "update-password" ? { password: input.password } : input.attributes;
        if (!attributes || typeof attributes !== "object") return res.status(400).json({ error: "User attributes are required." });
        result = await supabaseRequest("/user", { method: "PUT", accessToken, body: attributes });
        break;
      }
      case "sync-local-password": {
        const accessToken = req.get("Authorization")?.replace(/^Bearer\s+/i, "");
        if (!accessToken || typeof input.password !== "string" || input.password.length < 8) {
          return res.status(400).json({ error: "A valid Supabase session and password of at least 8 characters are required." });
        }
        const verified = await supabaseRequest("/user", { method: "GET", accessToken });
        const email = verified.data?.email?.toLowerCase().trim();
        if (!verified.ok || !email) return res.status(401).json({ error: "Supabase session is invalid." });
        const user = await User.findOne({ where: { email } });
        if (user) {
          user.password = await bcrypt.hash(input.password, await bcrypt.genSalt(12));
          await user.save();
        }
        return res.json({ success: true });
      }
      case "identity-link": {
        const accessToken = req.get("Authorization")?.replace(/^Bearer\s+/i, "");
        if (!accessToken) return res.status(401).json({ error: "A Supabase access token is required." });
        if (!input.provider) return res.status(400).json({ error: "OAuth provider is required." });
        const { url } = supabaseConfig();
        const authorize = new URL(`${url}/auth/v1/user/identities/authorize`);
        authorize.searchParams.set("provider", input.provider);
        if (input.redirectTo) authorize.searchParams.set("redirect_to", input.redirectTo);
        if (input.scopes) authorize.searchParams.set("scopes", input.scopes);
        const response = await fetch(authorize, { headers: { apikey: supabaseConfig().key, Authorization: `Bearer ${accessToken}` } });
        const data = await response.json().catch(() => ({}));
        return response.ok ? res.json(data) : sendSupabaseError(res, { status: response.status, data }, action);
      }
      case "identity-unlink": {
        const accessToken = req.get("Authorization")?.replace(/^Bearer\s+/i, "");
        if (!accessToken) return res.status(401).json({ error: "A Supabase access token is required." });
        result = await supabaseRequest(`/user/identities/${encodeURIComponent(input.identityId || "")}`, { method: "DELETE", accessToken });
        break;
      }
      case "mfa-list": {
        const accessToken = req.get("Authorization")?.replace(/^Bearer\s+/i, "");
        if (!accessToken) return res.status(401).json({ error: "A Supabase access token is required." });
        result = await supabaseRequest("/user", { method: "GET", accessToken });
        if (!result.ok) return sendSupabaseError(res, result, action);
        const factors = Array.isArray(result.data?.factors) ? result.data.factors : [];
        return res.json({
          all: factors,
          totp: factors.filter((factor) => (factor.factor_type || factor.type) === "totp"),
          phone: factors.filter((factor) => (factor.factor_type || factor.type) === "phone"),
        });
      }
      case "refresh":
        if (!input.refreshToken) return res.status(400).json({ error: "Refresh token is required." });
        result = await supabaseRequest("/token?grant_type=refresh_token", { body: { refresh_token: input.refreshToken } });
        break;
      case "logout": {
        const accessToken = req.get("Authorization")?.replace(/^Bearer\s+/i, "");
        if (!accessToken) return res.status(401).json({ error: "A Supabase access token is required." });
        result = await supabaseRequest("/logout", { accessToken });
        break;
      }
      case "oauth": {
        if (!input.provider) return res.status(400).json({ error: "OAuth provider is required." });
        const { url, key } = supabaseConfig();
        const authorize = new URL(`${url}/auth/v1/authorize`);
        authorize.searchParams.set("provider", input.provider);
        if (input.redirectTo) authorize.searchParams.set("redirect_to", input.redirectTo);
        if (input.scopes) authorize.searchParams.set("scopes", input.scopes);
        return res.json({ url: authorize.toString(), publishableKey: key });
      }
      case "mfa-enroll":
      case "mfa-unenroll":
      case "mfa-challenge":
      case "mfa-verify":
      case "mfa-authenticate": {
        const accessToken = req.get("Authorization")?.replace(/^Bearer\s+/i, "");
        if (!accessToken) return res.status(401).json({ error: "A Supabase access token is required." });
        const id = encodeURIComponent(input.factorId || "");
        const routes = {
          "mfa-list": ["/factors", "GET", undefined],
          "mfa-enroll": ["/factors", "POST", { factor_type: input.factorType || "totp", friendly_name: input.friendlyName, issuer: input.issuer, ...(input.phone ? { phone: input.phone } : {}) }],
          "mfa-unenroll": [`/factors/${id}`, "DELETE", undefined],
          "mfa-challenge": [`/factors/${id}/challenge`, "POST", {}],
          "mfa-verify": [`/factors/${id}/verify`, "POST", { challenge_id: input.challengeId, code: input.code }],
          "mfa-authenticate": [`/factors/${id}/challenge`, "POST", {}],
        };
        const [path, method, body] = routes[action];
        result = await supabaseRequest(path, { method, accessToken, body });
        break;
      }
      default:
        return res.status(400).json({ error: "Unknown Supabase Auth action." });
    }
    if (!result.ok) return sendSupabaseError(res, result, action);
    return res.json(result.data || { success: true });
  } catch (error) {
    console.error("[Supabase Auth Proxy Error]:", error.message);
    return res.status(503).json({ error: "Supabase Auth is not configured or temporarily unavailable." });
  }
};

export const exchangeSupabaseSession = async (req, res) => {
  try {
    const token = req.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "A Supabase access token is required." });
    const result = await supabaseRequest("/user", { method: "GET", accessToken: token });
    if (!result.ok || !result.data?.id || (!result.data?.email && !result.data?.phone)) return res.status(401).json({ error: "Supabase session is invalid or expired." });
    const factors = Array.isArray(result.data.factors) ? result.data.factors : [];
    const hasVerifiedFactor = factors.some((factor) => factor.status === "verified");
    let assuranceLevel;
    try {
      assuranceLevel = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")).aal;
    } catch { /* The Supabase /user request above remains the token validity check. */ }
    if (hasVerifiedFactor && assuranceLevel !== "aal2") {
      return res.status(403).json({ error: "A second factor is required to finish signing in.", code: "mfa_required" });
    }
    const authUser = result.data;
    const email = authUser.email?.toLowerCase().trim() || `${authUser.phone.replace(/\D/g, "")}@phone.users.codecampus.local`;
    const metadata = authUser.user_metadata || {};
    let user = await User.findOne({ where: { email } });
    if (!user) {
      const base = (metadata.name || email.split("@")[0]).trim().slice(0, 100) || "Student";
      const usernameBase = email.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "").slice(0, 40) || "student";
      let username = usernameBase;
      for (let suffix = 1; await User.findOne({ where: { username } }); suffix += 1) username = `${usernameBase}_${suffix}`;
      const role = "student";
      user = await User.create({
        name: base,
        username,
        email,
        password: null,
        role,
        authProvider: "supabase",
        college: metadata.college || "",
        degree: metadata.degree || "",
        permissions: DEFAULT_PERMISSIONS[role],
        isActive: true,
      });
    } else if (user.isActive === false) {
      return res.status(403).json({ error: "Your account is deactivated. Please contact an administrator." });
    } else if (user.authProvider === "local") {
      user.authProvider = "supabase";
      await user.save();
    }
    return res.json(await createSession(user, req, res));
  } catch (error) {
    console.error("[Supabase Session Exchange Error]:", error.message);
    return res.status(503).json({ error: "Could not create the Code Campus session." });
  }
};
