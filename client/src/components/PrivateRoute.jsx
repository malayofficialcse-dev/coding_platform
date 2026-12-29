import { useContext, useRef } from "react";
import { AuthContext } from "../contexts/AuthContext";
import { Navigate } from "react-router-dom";
import { homePathFor } from "../lib/homePath";

/**
 * PrivateRoute
 *
 * Props:
 *   adminOnly        – allow only admin / super_admin (legacy)
 *   roles            – string[] of allowed roles (any match grants access)
 *   requirePerm      – { module, action } — must have that permission
 *   moduleAccess     – module key (e.g. "courses", "exams", "coding", "feed")
 */
export default function PrivateRoute({ children, adminOnly, roles, requirePerm, moduleAccess }) {
  const { user, loading, hasRole, hasPermission } = useContext(AuthContext);
  const wasSignedIn = useRef(false);
  if (user) wasSignedIn.current = true;

  if (loading) {
    return (
      <div style={{
        display: "grid",
        minHeight: "60vh",
        placeItems: "center",
        color: "var(--cc-muted)",
        fontSize: "var(--cc-text-sm)",
      }}>
        Loading…
      </div>
    );
  }

  // Logging out returns to the website; arriving signed out asks for a login.
  if (!user) return <Navigate to={wasSignedIn.current ? "/" : "/login"} replace />;

  // Legacy adminOnly prop
  if (adminOnly && !["admin", "super_admin"].includes(user.role)) {
    return <Navigate to={homePathFor(user)} replace />;
  }

  // Role-based guard
  if (roles && !hasRole(...roles)) {
    return <Navigate to="/unauthorized" replace />;
  }

  // Permission-based guard
  if (requirePerm && !hasPermission(requirePerm.module, requirePerm.action)) {
    return <Navigate to="/unauthorized" replace />;
  }

  // Module access guard for coordinators
  if (moduleAccess) {
    const role = user.role;
    // Admins, students, teachers, standard users have standard platform access
    if (!["exam_coordinator", "course_coordinator", "feed_coordinator"].includes(role)) {
      // Allowed
    } else {
      // For coordinators: check if module matches their core role or if view permission was granted
      const isCoreRole =
        (role === "course_coordinator" && moduleAccess === "courses") ||
        (role === "exam_coordinator" && moduleAccess === "exams") ||
        (role === "feed_coordinator" && moduleAccess === "feed");

      if (!isCoreRole && !hasPermission(moduleAccess, "view")) {
        return <Navigate to="/unauthorized" replace />;
      }
    }
  }

  return children;
}