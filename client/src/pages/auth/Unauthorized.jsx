import React, { useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthContext } from "../../contexts/AuthContext";
import SceneMount from "../../components/three/SceneMount";
import { homePathFor } from "../../lib/homePath";
import { Button } from "../../components/ui/button";

export default function Unauthorized() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  return (
    <div className="cc-shell cc-message">
      <div>
        <h1>You can’t open this page</h1>
        <p>
          Your account doesn’t have permission for it.
          {user && <> You’re signed in as <strong>{user.role?.replace(/_/g, " ")}</strong>.</>} Ask an administrator if you need access.
        </p>
        <div className="cc-hero-actions">
          <Button asChild><Link to={homePathFor(user)}>Go to your dashboard</Link></Button>
          <Button variant="outline" onClick={() => navigate(-1)}>Go back</Button>
        </div>
      </div>
      <SceneMount kind="mentor" />
    </div>
  );
}
