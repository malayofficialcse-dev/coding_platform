const COORDINATORS = ["exam_coordinator", "course_coordinator", "feed_coordinator"];

/** Where each account lands after signing in. `/` is the public website. */
export function homePathFor(user) {
  if (!user) return "/login";
  if (user.role === "super_admin") return "/admin/rbac";
  if (user.role === "admin") return "/admin";
  if (COORDINATORS.includes(user.role)) return "/coordinator";
  return "/dashboard";
}
