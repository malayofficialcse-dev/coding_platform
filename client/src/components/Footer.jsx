import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";

const LEARN = [
  { to: "/courses", label: "Courses" },
  { to: "/exams", label: "Exams" },
  { to: "/coding", label: "Coding problems" },
  { to: "/mentorship", label: "Mentorship" },
];
const COMMUNITY = [
  { to: "/", label: "Home feed" },
  { to: "/messages", label: "Messages" },
  { to: "/profile", label: "Profile" },
  { to: "/about", label: "About" },
];
const MANAGE = [
  { to: "/admin", label: "Admin panel" },
  { to: "/admin/courses", label: "Manage courses" },
  { to: "/admin/exams", label: "Manage exams" },
  { to: "/admin/coding-problems", label: "Manage coding" },
  { to: "/admin/students", label: "Students" },
];

export default function Footer() {
  const { user } = useContext(AuthContext);
  const isAdmin = ["admin", "super_admin"].includes(user?.role);
  const columns = [["Learn", LEARN], ["Community", COMMUNITY], ...(isAdmin ? [["Manage", MANAGE]] : [])];

  return (
    <footer className="cc-foot">
      <div className="cc-foot-inner">
        <div className="cc-foot-brand">
          <strong>Code Campus</strong>
          <p>Courses, exams, coding practice and mentors, in one place.</p>
          <a href="mailto:support@onlineexam.com">Contact support</a>
        </div>
        {columns.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            {links.map(({ to, label }) => <Link key={to} to={to}>{label}</Link>)}
          </nav>
        ))}
      </div>
      <div className="cc-foot-base">© {new Date().getFullYear()} Code Campus</div>
    </footer>
  );
}
