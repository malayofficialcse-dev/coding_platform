import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CornerDownLeft, Search } from "lucide-react";
import api from "../api/api";
import { Avatar } from "./ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

const matches = (value, q) => (value || "").toLowerCase().includes(q);

/** Ctrl+K search over pages and people. People load the first time it opens. */
export default function CommandPalette({ open, onOpenChange, pages }) {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState(null);
  const [failed, setFailed] = useState(false);
  const [cursor, setCursor] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open || users) return;
    let active = true;
    setFailed(false);
    api
      .get("/users")
      .then((res) => active && setUsers(Array.isArray(res.data) ? res.data : res.data?.users || []))
      .catch((err) => {
        console.error("Error loading users for search:", err);
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, [open, users]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pageHits = pages
      .filter((page) => !q || matches(page.label, q))
      .map((page) => ({ key: page.to, to: page.to, title: page.label, icon: page.icon }));
    const people = (users || [])
      .filter((u) => !q || matches(u.name, q) || matches(u.username, q) || matches(u.email, q))
      .slice(0, q ? 20 : 6)
      .map((u) => ({
        key: u._id || u.id,
        to: `/profile/${u._id || u.id}`,
        title: u.name || u.username,
        detail: `@${u.username || "user"}${u.role ? `, ${u.role.replaceAll("_", " ")}` : ""}`,
        image: u.profileImage,
        person: true,
      }));
    return [...pageHits, ...people];
  }, [query, pages, users]);

  const change = (next) => {
    if (!next) setQuery("");
    setCursor(0);
    onOpenChange(next);
  };

  const go = (item) => {
    if (!item) return;
    change(false);
    navigate(item.to);
  };

  const onKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      go(results[cursor]);
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || !results.length) return;
    event.preventDefault();
    const next = (cursor + step + results.length) % results.length;
    setCursor(next);
    document.getElementById(`cc-command-${next}`)?.scrollIntoView({ block: "nearest" });
  };

  const firstPerson = results.findIndex((item) => item.person);

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent side="top" className="cc-command">
        <DialogTitle className="visually-hidden">Search Code Campus</DialogTitle>
        <DialogDescription className="visually-hidden">Find pages and people. Use the arrow keys and Enter.</DialogDescription>
        <div className="cc-command-input">
          <Search size={18} aria-hidden="true" />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="cc-command-list"
            aria-activedescendant={results.length ? `cc-command-${cursor}` : undefined}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search pages and people"
          />
          <kbd>Esc</kbd>
        </div>
        <div className="cc-command-list" id="cc-command-list" role="listbox" aria-label="Results">
          {results.map((item, index) => (
            <React.Fragment key={item.key}>
              {index === 0 && !item.person && <div className="cc-command-group">Pages</div>}
              {index === firstPerson && <div className="cc-command-group">People</div>}
              <button
                type="button"
                role="option"
                id={`cc-command-${index}`}
                aria-selected={index === cursor}
                tabIndex={-1}
                onPointerMove={() => setCursor(index)}
                onClick={() => go(item)}
              >
                {item.person ? (
                  <Avatar src={item.image} name={item.title} size={32} />
                ) : (
                  <span className="cc-command-icon">{React.createElement(item.icon, { size: 17 })}</span>
                )}
                <span className="cc-command-text">
                  <strong>{item.title}</strong>
                  {item.detail && <small>{item.detail}</small>}
                </span>
                {index === cursor && <CornerDownLeft size={15} aria-hidden="true" />}
              </button>
            </React.Fragment>
          ))}
          {!results.length && <p className="cc-command-empty">Nothing matches “{query}”.</p>}
          {failed && <p className="cc-command-empty">People could not be loaded. Close and reopen search to retry.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
