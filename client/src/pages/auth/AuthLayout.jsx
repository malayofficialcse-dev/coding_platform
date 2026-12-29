import React from "react";
import coding from "../../assets/site/coding.webp";
import courses from "../../assets/site/courses.webp";
import "./AuthLayout.css";

export default function AuthLayout({ children, variant = "login" }) {
  const isSignup = variant === "signup";

  return (
    <div className={`cc-auth-page cc-auth-page--${variant}`}>
      <aside className="cc-auth-intro">
        <div className="cc-auth-intro-text">
          <h1>{isSignup ? "Start building today." : "Good to have you back."}</h1>
          <p>
            {isSignup
              ? "Courses, coding practice, exams and mentors, with a community learning alongside you."
              : "Your courses, submissions and mentor sessions are right where you left them."}
          </p>
        </div>
        <img className="cc-auth-shot" src={isSignup ? courses : coding} alt="" />
      </aside>

      <section className="cc-auth-form-panel">{children}</section>
    </div>
  );
}
