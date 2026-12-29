import React, { useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import CodeCampus from "../assets/image1.jpeg";
import { homePathFor } from "../lib/homePath";
import "./Site.css";

/** Log in and Sign up, or a way back in for someone already signed in. */
export function JoinButtons({ large = false }) {
  const { user, loading } = useContext(AuthContext);
  const size = large ? " site-btn--lg" : "";
  if (loading) return <div className="site-join" />;
  return (
    <div className="site-join">
      {user ? (
        <Link className={`site-btn site-btn--main${size}`} to={homePathFor(user)}>Go to dashboard</Link>
      ) : (
        <>
          <Link className={`site-btn${size}`} to="/login">Log in</Link>
          <Link className={`site-btn site-btn--main${size}`} to="/signup">Sign up</Link>
        </>
      )}
    </div>
  );
}

/** Public website bar: the brand, then Log in and Sign up. */
export default function SiteHeader() {
  const { pathname } = useLocation();
  return (
    // The website always wears the brand palette, whatever theme the app uses.
    <header className="site-bar" data-theme={pathname === "/" ? "campus" : undefined}>
      <div className="site-bar-inner">
        <Link to="/" className="site-brand" aria-label="Code Campus home">
          <img src={CodeCampus} alt="" />
          <span>Code Campus</span>
        </Link>
        <JoinButtons />
      </div>
    </header>
  );
}
