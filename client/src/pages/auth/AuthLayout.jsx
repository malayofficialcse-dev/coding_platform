import React from "react";
import SceneMount from "../../components/three/SceneMount";
import "./AuthLayout.css";

export default function AuthLayout({ children, variant = "login" }) {
  const isSignup = variant === "signup";

  return (
    <div className={`cc-auth-page cc-auth-page--${variant}`}>
      <aside className="cc-auth-intro">
        <SceneMount kind={isSignup ? "course" : "code"} zoom={0.86} className="cc-auth-scene" />
        <div className="cc-auth-intro-text">
          <h1>{isSignup ? "Start building today." : "Good to have you back."}</h1>
          <p>
            {isSignup
              ? "Courses, coding practice, exams and mentors, with a community learning alongside you."
              : "Your courses, submissions and mentor sessions are right where you left them."}
          </p>
        </div>
      </aside>

      <section className="cc-auth-form-panel">{children}</section>
    </div>
  );
}
