import React from "react";
import SceneMount from "./three/SceneMount";

/**
 * Opening band shared by every section page. `kind` picks the 3D emblem and the
 * section colour: course | exam | code | mentor | admin | community.
 */
export default function PageHero({ kind = "code", title, description, actions, children, compact = false }) {
  return (
    <header className={`cc-hero cc-hero--${kind}${compact ? " cc-hero--compact" : ""}`}>
      <div className="cc-hero-copy">
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {children}
        {actions && <div className="cc-hero-actions">{actions}</div>}
      </div>
      {!compact && <SceneMount kind={kind} zoom={0.9} className="cc-hero-scene" />}
    </header>
  );
}
