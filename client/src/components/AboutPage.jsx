import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ClipboardCheck, Code2, MessagesSquare, Rss, UsersRound } from "lucide-react";
import Mission from "../assets/Mission.png";
import { AuthContext } from "../contexts/AuthContext";
import PageHero from "./PageHero";
import { Button } from "./ui/button";

const FEATURES = [
  { to: "/dashboard", label: "Community feed", detail: "Ask questions, share snippets and run other people’s code right in the post.", icon: Rss, tone: "--cc-primary" },
  { to: "/courses", label: "Courses", detail: "Structured modules with progress tracking and a certificate when you finish.", icon: BookOpen, tone: "--cc-mod-course" },
  { to: "/exams", label: "Exams", detail: "Timed papers with instant scoring and a full breakdown of your answers.", icon: ClipboardCheck, tone: "--cc-mod-exam" },
  { to: "/coding", label: "Coding problems", detail: "Data structures and algorithms practice, tested in the browser.", icon: Code2, tone: "--cc-mod-code" },
  { to: "/mentorship", label: "Mentorship", detail: "Live classes and one-to-one sessions with people who have done the work.", icon: UsersRound, tone: "--cc-mod-mentor" },
  { to: "/messages", label: "Messages", detail: "Chat and call classmates and mentors in real time.", icon: MessagesSquare, tone: "--cc-primary" },
];

export default function AboutPage() {
  const { user } = useContext(AuthContext);
  return (
    <div className="cc-shell">
      <PageHero
        compact
        kind="course"
        title="One campus for learning to code"
        description="Code Campus brings courses, exams, coding practice, mentors and a community together, so nothing you learn happens in isolation."
        actions={!user && <Button asChild size="lg"><Link to="/signup">Create an account</Link></Button>}
      />
      <div className="cc-action-grid cc-stagger" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        {FEATURES.map(({ to, label, detail, icon: Icon, tone }) => (
          <Link key={to} to={to} className="cc-action-tile" style={{ "--tone": `var(${tone})` }}>
            <span>{React.createElement(Icon, { size: 20, "aria-hidden": true })}</span>
            <strong>{label}</strong>
            <small>{detail}</small>
          </Link>
        ))}
      </div>
      <section className="tw:my-16 tw:grid tw:items-center tw:gap-12 tw:lg:grid-cols-2">
        <div>
          <h2 className="tw:m-0 tw:text-4xl tw:font-bold">Why we built it</h2>
          <p className="tw:mt-5 tw:text-[17px] tw:text-dim">
            Learning should be accessible, engaging and practical for every student, whatever their background.
          </p>
          <p className="tw:text-[17px] tw:text-dim">
            So we put lessons, problem solving, assessment and mentorship side by side. You learn something, use it the same day, and talk it through with people a step ahead of you.
          </p>
        </div>
        <img src={Mission} alt="Students learning together" loading="lazy" className="tw:w-full tw:rounded-sm tw:border tw:border-solid tw:border-line" />
      </section>
    </div>
  );
}
