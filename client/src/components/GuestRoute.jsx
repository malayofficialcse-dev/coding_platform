import React, { useContext, useRef } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import { homePathFor } from "../lib/homePath";

/**
 * Login and signup are for signed-out visitors. Only someone who was already
 * signed in on arrival is sent on: signing up as a mentor still has work to do
 * after the session starts, so the form must not disappear underneath it.
 */
export default function GuestRoute({ children }) {
  const { user, loading } = useContext(AuthContext);
  const arrivedSignedIn = useRef(null);
  if (loading) return <div className="cc-route-loading" role="status"><span className="visually-hidden">Loading page</span></div>;
  if (arrivedSignedIn.current === null) arrivedSignedIn.current = Boolean(user);
  if (arrivedSignedIn.current && user) return <Navigate to={homePathFor(user)} replace />;
  return children;
}
