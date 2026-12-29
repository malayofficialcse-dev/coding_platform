import React from "react";
import { Link, useNavigate } from "react-router-dom";
import SceneMount from "../components/three/SceneMount";
import { Button } from "../components/ui/button";

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="cc-shell cc-message">
      <div>
        <h1>This page doesn’t exist</h1>
        <p>The link may be old or mistyped. Head home, or go back to where you were.</p>
        <div className="cc-hero-actions">
          <Button asChild><Link to="/">Go home</Link></Button>
          <Button variant="outline" onClick={() => navigate(-1)}>Go back</Button>
        </div>
      </div>
      <SceneMount kind="code" />
    </div>
  );
}
