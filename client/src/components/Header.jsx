import React, { useContext, useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Bell,
  BookOpen,
  ClipboardCheck,
  Code2,
  History,
  House,
  Info,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  Search,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { AuthContext } from "../contexts/AuthContext";
import NotificationBell from "./NotificationBell";
import CodeCampus from "../assets/image1.jpeg";
import ThemePicker from "./ThemePicker";
import CommandPalette from "./CommandPalette";
import { Avatar } from "./ui/avatar";
import { Button } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const NAV = {
  home: { to: "/", label: "Home", icon: House, tone: "--cc-primary" },
  courses: { to: "/courses", label: "Courses", icon: BookOpen, tone: "--cc-mod-course" },
  exams: { to: "/exams", label: "Exams", icon: ClipboardCheck, tone: "--cc-mod-exam" },
  coding: { to: "/coding", label: "Coding", icon: Code2, tone: "--cc-mod-code" },
  mentorship: { to: "/mentorship", label: "Mentorship", icon: UsersRound, tone: "--cc-mod-mentor" },
  messages: { to: "/messages", label: "Messages", icon: MessagesSquare, tone: "--cc-primary" },
  about: { to: "/about", label: "About", icon: Info, tone: "--cc-primary" },
};

const NavMarker = motion.i;

const COORDINATORS = ["exam_coordinator", "course_coordinator", "feed_coordinator"];

/** Coordinators only see their own module plus whatever was explicitly granted. */
function navigationFor(user) {
  if (!user) return [NAV.home, NAV.about];
  if (!COORDINATORS.includes(user.role)) {
    const known = ["super_admin", "admin", "student", "user", "teacher", "mentor"].includes(user.role);
    if (known) {
      return [NAV.home, NAV.courses, NAV.exams, NAV.coding, NAV.mentorship, NAV.messages, NAV.about];
    }
  }
  const granted = (module) =>
    user.permissions?.[module]?.view === true || user.permissions?.[module]?.create === true;
  return [
    NAV.home,
    (user.role === "course_coordinator" || granted("courses")) && NAV.courses,
    (user.role === "exam_coordinator" || granted("exams")) && NAV.exams,
    granted("coding") && NAV.coding,
    NAV.mentorship,
    (user.role === "feed_coordinator" || granted("feed")) && NAV.messages,
    NAV.about,
  ].filter(Boolean);
}

function staffLinksFor(user) {
  const links = [];
  if (["admin", "super_admin"].includes(user?.role)) links.push({ to: "/admin", label: "Admin panel", icon: ShieldCheck });
  if (user?.role === "super_admin") links.push({ to: "/admin/rbac", label: "Roles and access", icon: KeyRound });
  if (COORDINATORS.includes(user?.role)) links.push({ to: "/coordinator", label: "My dashboard", icon: LayoutDashboard });
  return links;
}

const ACCOUNT_LINKS = [
  { to: "/profile", label: "My profile", icon: UserRound },
  { to: "/my-attempts", label: "Exam history", icon: History },
  { to: "/account/security", label: "Security", icon: ShieldCheck },
];

const isActivePath = (pathname, to) => (to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`));

export default function Header() {
  const { user, logout } = useContext(AuthContext);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const navItems = useMemo(() => navigationFor(user), [user]);
  const staffLinks = useMemo(() => staffLinksFor(user), [user]);
  const displayName = user?.name || user?.username || "";

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const signOut = () => {
    logout();
    setMenuOpen(false);
  };

  const drawerLink = ({ to, label, icon: Icon }) => (
    <NavLink key={to} to={to} end={to === "/"} onClick={() => setMenuOpen(false)} className="cc-drawer-link">
      {React.createElement(Icon, { size: 18, "aria-hidden": true })} {label}
    </NavLink>
  );

  return (
    <header className="cc-topbar">
      <div className="cc-topbar-inner">
        <Link to="/" className="cc-topbar-brand" aria-label="Code Campus home">
          <img src={CodeCampus} alt="" />
          <span>Code Campus</span>
        </Link>

        <nav className="cc-topbar-nav" aria-label="Main">
          {navItems.map(({ to, label, tone }) => {
            const active = isActivePath(pathname, to);
            return (
              <Link key={to} to={to} className={active ? "is-active" : ""} aria-current={active ? "page" : undefined}>
                {label}
                {active && (
                  <NavMarker
                    layoutId="cc-nav-marker"
                    aria-hidden="true"
                    style={{ background: `var(${tone})` }}
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="cc-topbar-actions">
          <button type="button" className="cc-topbar-search" onClick={() => setSearchOpen(true)} aria-label="Search Code Campus">
            <Search size={16} aria-hidden="true" />
            <span>Search</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className="cc-topbar-theme">
            <ThemePicker variant="popover" />
          </div>
          {user ? (
            <>
              <NotificationBell />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="cc-topbar-avatar" aria-label="Open account menu">
                    <Avatar src={user.profileImage} name={displayName} size={36} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <div className="tw:px-2.5 tw:pt-1.5 tw:pb-2">
                    <div className="tw:truncate tw:text-sm tw:font-semibold">{displayName}</div>
                    <div className="tw:truncate tw:text-xs tw:text-dim">@{user.username}</div>
                  </div>
                  <DropdownMenuSeparator />
                  {[...ACCOUNT_LINKS, ...staffLinks].map(({ to, label, icon: Icon }) => (
                    <DropdownMenuItem key={to} onSelect={() => navigate(to)}>
                      {React.createElement(Icon, { size: 16, "aria-hidden": true })} {label}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem danger onSelect={signOut}>
                    <LogOut size={16} aria-hidden="true" /> Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <div className="cc-topbar-guest">
              <Button asChild variant="ghost" size="sm"><Link to="/login">Log in</Link></Button>
              <Button asChild size="sm"><Link to="/signup">Sign up</Link></Button>
            </div>
          )}
          <button type="button" className="cc-topbar-burger" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent side="right">
          <div className="tw:flex tw:items-center tw:justify-between tw:border-0 tw:border-b tw:border-solid tw:border-line tw:px-5 tw:py-4">
            <DialogTitle className="tw:m-0 tw:font-display tw:text-lg tw:font-bold">Menu</DialogTitle>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" aria-label="Close menu"><X size={18} /></Button>
            </DialogClose>
          </div>
          <DialogDescription className="visually-hidden">Site navigation and account links</DialogDescription>
          <div className="tw:flex tw:flex-col tw:gap-1 tw:p-3">
            <button
              type="button"
              className="cc-drawer-link"
              onClick={() => {
                setMenuOpen(false);
                setSearchOpen(true);
              }}
            >
              <Search size={18} aria-hidden="true" /> Search
            </button>
            {navItems.map(drawerLink)}
            {user && drawerLink({ to: "/notifications", label: "Notifications", icon: Bell })}
            <hr className="tw:my-2 tw:border-line" />
            {user && [...ACCOUNT_LINKS, ...staffLinks].map(drawerLink)}
            <ThemePicker variant="drawer" onSelect={() => setMenuOpen(false)} />
            {user ? (
              <button type="button" className="cc-drawer-link is-danger" onClick={signOut}>
                <LogOut size={18} aria-hidden="true" /> Log out
              </button>
            ) : (
              <div className="tw:mt-2 tw:grid tw:grid-cols-2 tw:gap-2">
                <Button asChild variant="outline"><Link to="/login" onClick={() => setMenuOpen(false)}>Log in</Link></Button>
                <Button asChild><Link to="/signup" onClick={() => setMenuOpen(false)}>Sign up</Link></Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} pages={[...navItems, ...(user ? ACCOUNT_LINKS : []), ...staffLinks]} />
    </header>
  );
}
