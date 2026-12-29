import React, { useState } from "react";

const TONES = ["--cc-mod-course", "--cc-mod-code", "--cc-mod-mentor", "--cc-mod-exam"];

/** Course artwork, or a titled cover in the course's own colour when there is none. */
export default function CourseCover({ src, title = "" }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return <img src={src} alt={title} loading="lazy" onError={() => setFailed(true)} />;
  }
  const tone = TONES[[...title].reduce((sum, ch) => sum + ch.codePointAt(0), 0) % TONES.length];
  return (
    <div className="cc-cover" style={{ "--tone": `var(${tone})` }} aria-hidden="true">
      <span>{title}</span>
    </div>
  );
}
