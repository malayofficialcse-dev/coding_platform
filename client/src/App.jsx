import React, { lazy, Suspense, useEffect, useRef } from "react";
import { BrowserRouter, Routes, Route, useLocation, useNavigationType } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import Header from "./components/Header";
import Footer from "./components/Footer";
import PrivateRoute from "./components/PrivateRoute";
import GuestRoute from "./components/GuestRoute";
import AIChatbot from "./components/AIChatbot/AIChatbot";
import { useCardTilt } from "./lib/useAmbientMotion";
import { useTheme } from "./contexts/ThemeContext";

const Landing        = lazy(() => import("./pages/Landing"));
const Dashboard      = lazy(() => import("./pages/Dashboard"));
const Login          = lazy(() => import("./pages/auth/Login"));
const Signup         = lazy(() => import("./pages/auth/Signup"));
const OAuthCallback  = lazy(() => import("./pages/auth/OAuthCallback"));
const Security       = lazy(() => import("./pages/auth/Security"));
const ResetPassword  = lazy(() => import("./pages/auth/ResetPassword"));
const NotFound       = lazy(() => import("./pages/NotFound"));
const Unauthorized   = lazy(() => import("./pages/auth/Unauthorized"));
const Profile        = lazy(() => import("./pages/Profile"));
const ExamList       = lazy(() => import("./pages/exams/ExamList"));
const TakeExam       = lazy(() => import("./pages/exams/TakeExam"));
const Result         = lazy(() => import("./pages/exams/Result"));
const MyAttempts     = lazy(() => import("./pages/exams/MyAttempts"));

// ── Admin / Super Admin ──────────────────────────────────────────────────────
const AdminDashboard      = lazy(() => import("./pages/admin/AdminDashboard"));
const SuperAdminPanel     = lazy(() => import("./pages/admin/SuperAdminPanel"));
const AdminExamList       = lazy(() => import("./pages/admin/AdminExamList"));
const CreateExam          = lazy(() => import("./pages/admin/CreateExam"));
const UserList            = lazy(() => import("./pages/admin/UserList"));
const ExamAnalytics       = lazy(() => import("./pages/admin/ExamAnalytics"));
const AnalyticsOverview   = lazy(() => import("./pages/admin/AnalyticsOverview"));
const AdminCourseList     = lazy(() => import("./pages/admin/AdminCourseList"));
const AddCourse           = lazy(() => import("./pages/admin/AddCourse"));
const AddContent          = lazy(() => import("./pages/admin/AddContent"));
const AdminCourseEdit     = lazy(() => import("./pages/admin/AdminCourseEdit"));
const AdminPostControl    = lazy(() => import("./pages/admin/AdminPostControl"));
const AdminCodingProblems = lazy(() =>
  import("./pages/admin/AdminCodingProblems").then(m => ({ default: m.AdminCodingProblems }))
);
const AdminCodingAnalytics = lazy(() => import("./pages/admin/AdminCodingAnalytics"));

// ── Coordinator Dashboards ───────────────────────────────────────────────────
const CoordinatorDashboard = lazy(() => import("./pages/admin/CoordinatorDashboard"));

// ── Courses / Coding ─────────────────────────────────────────────────────────
const CourseList      = lazy(() => import("./pages/courses/CourseList"));
const CourseDetail    = lazy(() => import("./pages/courses/CourseDetail"));
const EnrollCourse    = lazy(() => import("./pages/courses/EnrollCourse"));
const CodingProblems  = lazy(() =>
  import("./pages/code/CodingProblems").then(m => ({ default: m.CodingProblems }))
);
const SolveProblem    = lazy(() =>
  import("./pages/code/SolveProblem").then(m => ({ default: m.SolveProblem }))
);
const CodingAnalytics = lazy(() => import("./pages/code/CodingAnalytics"));

// ── Social ────────────────────────────────────────────────────────────────────
const PostToProfile = lazy(() => import("./pages/PostToProfile"));
const ChatPage      = lazy(() => import("./pages/ChatPage"));
const Mentorship    = lazy(() => import("./pages/Mentorship"));
const MentorRoom    = lazy(() => import("./pages/MentorRoom"));
const AboutPage     = lazy(() => import("./components/AboutPage"));
const Notifications = lazy(() => import("./components/Notifications"));

// ── Role sets ─────────────────────────────────────────────────────────────────
const ADMIN_ROLES       = ["admin", "super_admin"];
const COORDINATOR_ROLES = ["admin", "super_admin", "exam_coordinator", "course_coordinator", "feed_coordinator"];
const EXAM_ROLES        = ["admin", "super_admin", "exam_coordinator"];
const COURSE_ROLES      = ["admin", "super_admin", "course_coordinator"];
const FEED_ROLES        = ["admin", "super_admin", "feed_coordinator"];

/** Starts each route at the top with a short fade. Pages are never remounted. */
function RouteStage({ children }) {
  const stage = useRef(null);
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  const navigationRef = useRef(navigation);
  navigationRef.current = navigation;
  useEffect(() => {
    // Back and forward keep the browser's own scroll position.
    if (navigationRef.current !== "POP") window.scrollTo(0, 0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    stage.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
  }, [pathname]);
  return <main ref={stage} className="cc-site-main">{children}</main>;
}

/** The tutor belongs to the app, not to the public website. */
function MemberAssistant() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  return user && pathname !== "/" ? <AIChatbot /> : null;
}

function App() {
  useCardTilt();
  const { isDark } = useTheme();
  return (
    <AuthProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Header />
        <RouteStage>
          <Suspense fallback={<div className="cc-route-loading" role="status"><span className="tw:loading tw:loading-bars tw:text-primary" aria-hidden="true" /><span className="visually-hidden">Loading page</span></div>}>
            <Routes>
              {/* ── Public ── */}
              <Route path="/"        element={<Landing />} />
              <Route path="/about"   element={<AboutPage />} />
              <Route path="/login"   element={<GuestRoute><Login /></GuestRoute>} />
              <Route path="/signup"  element={<GuestRoute><Signup /></GuestRoute>} />
              <Route path="/oauth-callback" element={<OAuthCallback />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/unauthorized" element={<PrivateRoute><Unauthorized /></PrivateRoute>} />

              {/* ── Authenticated ── */}
              <Route path="/dashboard"     element={<PrivateRoute><Dashboard /></PrivateRoute>} />
              <Route path="/notifications" element={<PrivateRoute><Notifications /></PrivateRoute>} />
              <Route path="/profile"       element={<PrivateRoute><Profile /></PrivateRoute>} />
              <Route path="/account/security" element={<PrivateRoute><Security /></PrivateRoute>} />
              <Route path="/profile/:id"   element={<PrivateRoute><PostToProfile /></PrivateRoute>} />
              <Route path="/my-attempts"   element={<PrivateRoute><MyAttempts /></PrivateRoute>} />
              <Route path="/messages"      element={<PrivateRoute><ChatPage /></PrivateRoute>} />
              <Route path="/mentorship"    element={<PrivateRoute><Mentorship /></PrivateRoute>} />
              <Route path="/mentorship/room/:id" element={<PrivateRoute><MentorRoom /></PrivateRoute>} />
              <Route path="/courses"       element={<PrivateRoute moduleAccess="courses"><CourseList /></PrivateRoute>} />
              <Route path="/courses/:id"   element={<PrivateRoute moduleAccess="courses"><CourseDetail /></PrivateRoute>} />
              <Route path="/enroll/:id"    element={<PrivateRoute moduleAccess="courses"><EnrollCourse /></PrivateRoute>} />
              <Route path="/coding"        element={<PrivateRoute moduleAccess="coding"><CodingProblems /></PrivateRoute>} />
              <Route path="/coding/problems/:id" element={<PrivateRoute moduleAccess="coding"><SolveProblem /></PrivateRoute>} />
              <Route path="/coding/analytics"    element={<PrivateRoute moduleAccess="coding"><CodingAnalytics /></PrivateRoute>} />

              {/* ── Exams ── */}
              <Route path="/exams"         element={<PrivateRoute moduleAccess="exams"><ExamList /></PrivateRoute>} />
              <Route path="/take/:id"      element={<PrivateRoute moduleAccess="exams"><TakeExam /></PrivateRoute>} />
              <Route path="/result/:attemptId" element={<PrivateRoute moduleAccess="exams"><Result /></PrivateRoute>} />

              {/* ── Coordinator Dashboards ── */}
              <Route
                path="/coordinator"
                element={
                  <PrivateRoute roles={COORDINATOR_ROLES}>
                    <CoordinatorDashboard />
                  </PrivateRoute>
                }
              />

              {/* ── Super Admin — RBAC Control Panel ── */}
              <Route
                path="/admin/rbac"
                element={
                  <PrivateRoute roles={["super_admin"]}>
                    <SuperAdminPanel />
                  </PrivateRoute>
                }
              />

              {/* ── Admin Dashboard (admin + super_admin) ── */}
              <Route path="/admin" element={<PrivateRoute adminOnly><AdminDashboard /></PrivateRoute>} />

              {/* ── Exam Management ── */}
              <Route path="/admin/exams"              element={<PrivateRoute roles={EXAM_ROLES}><AdminExamList /></PrivateRoute>} />
              <Route path="/admin/create"             element={<PrivateRoute roles={EXAM_ROLES} requirePerm={{module:"exams",action:"create"}}><CreateExam /></PrivateRoute>} />
              <Route path="/admin/exams/:id"          element={<PrivateRoute roles={EXAM_ROLES} requirePerm={{module:"exams",action:"edit"}}><CreateExam /></PrivateRoute>} />
              <Route path="/admin/exams/:id/analytics"element={<PrivateRoute roles={EXAM_ROLES}><ExamAnalytics /></PrivateRoute>} />
              <Route path="/admin/exams/analytics/:id"element={<PrivateRoute roles={EXAM_ROLES}><ExamAnalytics /></PrivateRoute>} />
              <Route path="/admin/analytics"          element={<PrivateRoute roles={EXAM_ROLES}><AnalyticsOverview /></PrivateRoute>} />

              {/* ── Course Management ── */}
              <Route path="/admin/courses"             element={<PrivateRoute roles={COURSE_ROLES}><AdminCourseList /></PrivateRoute>} />
              <Route path="/admin/courses/create"      element={<PrivateRoute roles={COURSE_ROLES} requirePerm={{module:"courses",action:"create"}}><AddCourse /></PrivateRoute>} />
              <Route path="/admin/courses/:id/content" element={<PrivateRoute roles={COURSE_ROLES} requirePerm={{module:"courses",action:"edit"}}><AddContent /></PrivateRoute>} />
              <Route path="/admin/courses/:id/edit"    element={<PrivateRoute roles={COURSE_ROLES} requirePerm={{module:"courses",action:"edit"}}><AdminCourseEdit /></PrivateRoute>} />

              {/* ── Feed / Posts ── */}
              <Route path="/admin/post-control" element={<PrivateRoute roles={FEED_ROLES} requirePerm={{module:"feed",action:"delete"}}><AdminPostControl /></PrivateRoute>} />

              {/* ── Coding Problems ── */}
              <Route path="/admin/coding-problems" element={<PrivateRoute adminOnly><AdminCodingProblems /></PrivateRoute>} />
              <Route path="/admin/coding-analytics" element={<PrivateRoute adminOnly><AdminCodingAnalytics /></PrivateRoute>} />

              <Route path="*" element={<NotFound />} />

              {/* ── User Lists ── */}
              <Route path="/admin/students" element={<PrivateRoute adminOnly><UserList type="student" /></PrivateRoute>} />
              <Route path="/admin/admins"   element={<PrivateRoute adminOnly><UserList type="admin" /></PrivateRoute>} />
            </Routes>
          </Suspense>
        </RouteStage>
        <Footer />
        <MemberAssistant />
        <ToastContainer position="bottom-left" autoClose={4000} theme={isDark ? "dark" : "light"} />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
