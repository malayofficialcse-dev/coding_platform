import api from "./api";
import { setAccessToken } from "./accessToken";

const SESSION_KEY = "code-campus-supabase-session";

export const getSupabaseSession = () => {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
};

const saveSupabaseSession = (session) => {
  if (session?.access_token) {
    const normalized = session.expires_at ? session : { ...session, expires_at: Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600) };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(normalized));
  }
  else sessionStorage.removeItem(SESSION_KEY);
};
export const setSupabaseSession = saveSupabaseSession;

export async function refreshSupabaseSession() {
  const session = getSupabaseSession();
  if (!session?.refresh_token) throw new Error("Supabase refresh session is unavailable.");
  const { data } = await api.post("/auth/supabase", { action: "refresh", refreshToken: session.refresh_token }, { skipAccessToken: true });
  saveSupabaseSession(data);
  return data;
}

export async function supabaseAuth(action, payload = {}, session = getSupabaseSession()) {
  if (session?.expires_at && session.expires_at <= Math.floor(Date.now() / 1000) + 30 && session.refresh_token) {
    session = await refreshSupabaseSession();
  }
  const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
  const { data } = await api.post("/auth/supabase", { action, ...payload }, { headers, skipAccessToken: true });
  if (data?.access_token) saveSupabaseSession(data);
  return data;
}

export async function exchangeSupabaseSession(session) {
  if (!session?.access_token) throw new Error("No Supabase session was returned.");
  saveSupabaseSession(session);
  const { data } = await api.post("/auth/supabase/exchange", {}, {
    headers: { Authorization: `Bearer ${session.access_token}` },
    skipAccessToken: true,
  });
  setAccessToken(data.accessToken);
  window.dispatchEvent(new CustomEvent("code-campus:supabase-session", { detail: session }));
  return data;
}

export async function beginSupabaseOAuth(provider, redirectTo = `${window.location.origin}/oauth-callback`) {
  const { url } = await supabaseAuth("oauth", { provider, redirectTo });
  window.location.assign(url);
}

export const clearSupabaseSession = () => saveSupabaseSession(null);
