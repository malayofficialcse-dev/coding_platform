import React from "react";
import { Award, BookOpen, ChartNoAxesColumn, ClipboardCheck, Code2, MessagesSquare, ShieldCheck, UsersRound } from "lucide-react";
import { JoinButtons } from "../components/SiteHeader";
import coding from "../assets/site/coding.webp";
import courses from "../assets/site/courses.webp";
import exams from "../assets/site/exams.webp";
import mentors from "../assets/site/mentors.webp";
import community from "../assets/site/community.webp";
import staff from "../assets/site/staff.webp";
import "./Landing.css";

const FEATURES = [
  {
    title: "Courses that lead somewhere",
    text: "Work through structured modules at your own pace and always see how far you have come.",
    points: ["Code playground inside each lesson", "Personal notes you can export", "Certificate when you finish"],
    image: courses, alt: "A JavaScript course with its lesson list, progress bar and lesson content",
  },
  {
    title: "Exams with results you can use",
    text: "Sit timed papers in a monitored window, get your score as soon as you submit, then review every answer.",
    points: ["Fullscreen, camera and tab monitoring", "Instant scoring", "Full answer review and exam history"],
    image: exams, alt: "An exam result with the score and a review of each answer",
  },
  {
    title: "Mentors, live",
    text: "Join a masterclass, a small group or a one-to-one session, and ask the questions a video can’t answer.",
    points: ["Live video with chat, Q&A and polls", "Private one-to-one sessions", "Apply to teach when you sign up"],
    image: mentors, alt: "Upcoming mentor sessions with their times and formats",
  },
  {
    title: "A community that reads code",
    text: "Share a snippet, ask why it fails, or settle an argument with a poll. Code in the feed can be run on the spot.",
    points: ["Runnable code posts", "Direct messages, voice and video calls", "Suggestions for people to follow"],
    image: community, alt: "The community feed with a code snippet post",
  },
  {
    title: "Clear oversight for colleges",
    text: "Write exams, publish courses and follow results, while each coordinator sees only what they are responsible for.",
    points: ["Results by exam, batch and college", "Role-based permissions", "Export to Excel"],
    image: staff, alt: "Exam analytics with attempts, average score and pass rate",
  },
];

const EVERYTHING = [
  [BookOpen, "Learning", "Courses, lessons, notes, knowledge checks and progress tracking"],
  [Code2, "Coding practice", "Problems by topic and difficulty, editorials and submission history"],
  [ClipboardCheck, "Exams", "Timed papers, monitoring, instant scores and answer review"],
  [UsersRound, "Mentorship", "Masterclasses, small groups and one-to-one sessions"],
  [MessagesSquare, "Community", "Feed, polls, questions, messages and calls"],
  [ChartNoAxesColumn, "Analytics", "Your own coding progress, plus exam and batch reports for staff"],
  [Award, "Certificates", "Issued with your name when you complete a course"],
  [ShieldCheck, "Account security", "Google and GitHub sign-in, one-time codes and two-step verification"],
];

const QUESTIONS = [
  ["Does it cost anything?", "An account is free. Some courses are free too, and paid ones show their price before you enrol."],
  ["Do I need to install anything?", "No. The editor, exams and live sessions all run in your browser. Monitored exams ask for your camera."],
  ["Which languages can I practise?", "JavaScript, Python, C++ and Java."],
  ["Can I join as a mentor?", "Yes. Choose mentor when you sign up and tell us about your experience. An administrator reviews each application."],
];

export default function Landing() {
  return (
    <div className="lp" data-theme="campus">
      <section className="lp-hero">
        <div className="lp-wrap">
          <div className="lp-hero-copy">
            <h1>Learn to code, practise it and prove it</h1>
            <div>
              <p>Code Campus brings courses, coding problems, exams and live mentors together for students and colleges.</p>
              <JoinButtons large />
            </div>
          </div>
          <img className="lp-shot" src={coding} width="2040" height="1230" fetchPriority="high" alt="The Code Campus editor, with a coding problem beside a JavaScript solution" />
        </div>
      </section>

      <section className="lp-lead lp-wrap">
        <h2>Solve real problems in a real editor</h2>
        <p>Write JavaScript, Python, C++ or Java in your browser and run it against test cases. When you’re stuck, open the editorial or ask CodeBot, the built-in AI tutor.</p>
      </section>

      <div className="lp-wrap lp-features">
        {FEATURES.map(({ title, text, points, image, alt }) => (
          <section key={title}>
            <div>
              <h2>{title}</h2>
              <p>{text}</p>
              <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul>
            </div>
            <img className="lp-shot" src={image} width="1680" height="1140" loading="lazy" alt={alt} />
          </section>
        ))}
      </div>

      <section className="lp-all">
        <div className="lp-wrap">
          <h2>Everything in one account</h2>
          <dl>
            {EVERYTHING.map(([icon, name, detail]) => (
              <div key={name}>
                <dt>{React.createElement(icon, { size: 20, "aria-hidden": true })}{name}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="lp-faq lp-wrap">
        <h2>Common questions</h2>
        <dl>
          {QUESTIONS.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}
        </dl>
      </section>

      <section className="lp-close">
        <div className="lp-wrap">
          <h2>Start with your first course or problem today</h2>
          <JoinButtons large />
        </div>
      </section>
    </div>
  );
}
