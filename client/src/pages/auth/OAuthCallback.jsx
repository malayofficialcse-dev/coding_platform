import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import api from "../../api/api";
import { toast } from "react-toastify";
import AuthLayout from "./AuthLayout";
import { exchangeSupabaseSession, supabaseAuth } from "../../api/supabaseAuth";

export default function OAuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const [statusMessage, setStatusMessage] = useState("Completing secure authentication...");

  useEffect(() => {
    let active = true;

    const completeOAuth = async () => {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const error = params.get("error_description") || params.get("error") || hash.get("error_description") || hash.get("error_code") || hash.get("error");
      if (error) {
        window.history.replaceState({}, document.title, window.location.pathname);
        toast.error(error || "Social sign-in was cancelled or failed.");
        navigate("/login");
        return;
      }

      const token = params.get("token");
      const supabaseToken = hash.get("access_token");
      const tokenHash = params.get("token_hash");
      if (!token && !supabaseToken && !tokenHash) {
        toast.error("Authentication token was not returned.");
        navigate("/login");
        return;
      }

      // Immediately sanitize URL so the access token doesn't persist in browser history
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch {
        // ignore
      }

      try {
        setStatusMessage("Fetching user profile...");
        if (supabaseToken || tokenHash) {
          const session = supabaseToken ? {
            access_token: supabaseToken,
            refresh_token: hash.get("refresh_token"),
            token_type: hash.get("token_type") || "bearer",
            expires_in: Number(hash.get("expires_in")) || 3600,
            expires_at: Math.floor(Date.now() / 1000) + (Number(hash.get("expires_in")) || 3600),
          } : await supabaseAuth("verify-otp", { tokenHash, type: params.get("type") || "magiclink" }, null);
          const exchanged = await exchangeSupabaseSession(session);
          if (!active) return;
          login(exchanged.accessToken, exchanged.user);
          navigate("/");
          return;
        }
        // Fetch current authenticated user with the newly received token
        const res = await api.get("/auth/me", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!active) return;

        const userData = res.data?.user || res.data;
        login(token, userData);
        toast.success(`Welcome back, ${userData.name || "Coder"}!`);

        // Navigate based on user role
        const role = userData?.role;
        if (role === "super_admin") {
          navigate("/admin/rbac");
        } else if (role === "admin") {
          navigate("/admin");
        } else if (["exam_coordinator", "course_coordinator", "feed_coordinator"].includes(role)) {
          navigate("/coordinator");
        } else {
          navigate("/");
        }
      } catch (err) {
        console.error("[OAuth Callback Error]:", err);
        if (active) {
          toast.error("Could not complete social sign-in. Please try again.");
          navigate("/login");
        }
      }
    };

    completeOAuth();

    return () => {
      active = false;
    };
  }, [params, navigate, login]);

  return (
    <AuthLayout>
      <div className="cc-auth-form text-center py-5">
        <div className="spinner-border text-primary mb-3" style={{ width: "3rem", height: "3rem" }} role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <h4 className="fw-bold mb-2">Connecting to Code Campus</h4>
        <p className="text-muted">{statusMessage}</p>
      </div>
    </AuthLayout>
  );
}
