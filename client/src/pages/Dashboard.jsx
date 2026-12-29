import React, { useEffect, useState, useContext, useRef } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Bookmark, BookOpen, ChartNoAxesColumn, CircleHelp, ClipboardCheck, Code2, Image as ImageIcon,
  Repeat2, Rss, Search, TextAlignStart, UserCheck, UserPlus, UsersRound, X,
} from "lucide-react";
import api from "../api/api";
import { AuthContext } from "../contexts/AuthContext";
import PostCard from "../components/PostCard";
import PostFormModal from "../components/PostFormModal";
import ConnectionBadge from "../components/ConnectionBadge";
import PageHero from "../components/PageHero";
import SceneMount from "../components/three/SceneMount";
import { Avatar } from "../components/ui/avatar";
import { Button } from "../components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "../components/ui/dialog";
import { formatDateTime } from "../utils/formatDateTime";
import { executeGraphQL, GraphQLOperationError } from "../graphql/client";
import { HOME_DASHBOARD_QUERY, VIEWER_FOLLOWERS_QUERY } from "../graphql/dashboard/documents";
import { FeedSkeleton, PostSkeleton, PeerSkeleton } from "../components/skeletons/DashboardSkeleton";
import "./Dashboard.css";

const TabFill = motion.i;

const SECTIONS = [
  { to: "/courses", label: "Courses", detail: "Structured tracks", icon: BookOpen, tone: "--cc-mod-course" },
  { to: "/exams", label: "Exams", detail: "Timed assessments", icon: ClipboardCheck, tone: "--cc-mod-exam" },
  { to: "/coding", label: "Coding", detail: "Solve in the browser", icon: Code2, tone: "--cc-mod-code" },
  { to: "/mentorship", label: "Mentorship", detail: "Live sessions", icon: UsersRound, tone: "--cc-mod-mentor" },
];

const COMPOSE_KINDS = [
  { label: "Code", icon: Code2, tone: "--cc-mod-code" },
  { label: "Poll", icon: ChartNoAxesColumn, tone: "--cc-mod-exam" },
  { label: "Question", icon: CircleHelp, tone: "--cc-mod-mentor" },
  { label: "Image", icon: ImageIcon, tone: "--cc-mod-course" },
  { label: "Text", icon: TextAlignStart, tone: "--cc-muted" },
];

const FEED_TABS = [
  { id: "all", label: "All posts", icon: Rss },
  { id: "code", label: "Code", icon: Code2 },
  { id: "poll", label: "Polls", icon: ChartNoAxesColumn },
  { id: "question", label: "Questions", icon: CircleHelp },
  { id: "saved", label: "Saved", icon: Bookmark, membersOnly: true },
];

function PersonRow({ person, detail, canFollow, following, onToggle, onNavigate }) {
  const name = person.name || person.username;
  return (
    <div className="cc-person">
      <Link to={`/profile/${person._id || person.id}`} onClick={onNavigate}>
        <Avatar src={person.profileImage} name={name} size={40} />
        <span>
          <strong>{name}{person.degree && <ConnectionBadge degree={person.degree} size="xs" />}</strong>
          <small>{detail || `@${person.username}`}</small>
        </span>
      </Link>
      {canFollow && (
        <Button
          variant={following ? "ghost" : "soft"}
          size="icon"
          onClick={onToggle}
          aria-label={following ? `Unfollow ${name}` : `Follow ${name}`}
          title={following ? "Unfollow" : "Follow"}
        >
          {following ? <UserCheck size={16} /> : <UserPlus size={16} />}
        </Button>
      )}
    </div>
  );
}

export default function Dashboard() {
  const [posts, setPosts] = useState([]);
  const [users, setUsers] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [sidebarTab, setSidebarTab] = useState("all");
  const [showPostModal, setShowPostModal] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [postsPage, setPostsPage] = useState(1);
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [dashboardError, setDashboardError] = useState("");
  const [dashboardRefresh, setDashboardRefresh] = useState(0);
  const [followerCount, setFollowerCount] = useState(null);

  // Social Feed Tabs & Tag Filtering
  const [feedTab, setFeedTab] = useState("all"); // "all" | "code" | "poll" | "question" | "saved"
  const [activeTag, setActiveTag] = useState("");

  const { user } = useContext(AuthContext);
  const activeGroup = "General Feed";

  useEffect(() => {
    const userId = user?._id || user?.id;
    if (!userId) {
      setFollowerCount(null);
      return;
    }

    let cancelled = false;
    executeGraphQL(VIEWER_FOLLOWERS_QUERY, { id: String(userId) }, "ViewerFollowers")
      .then(({ myProfilePage }) => {
        if (!cancelled) {
          setFollowerCount(myProfilePage?.profile?.followersCount ?? 0);
        }
      })
      .catch((error) => {
        if (!cancelled) console.error("Failed to load follower count:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    setLoadingPosts(true);
    setDashboardError("");
    executeGraphQL(HOME_DASHBOARD_QUERY, { first: 20 }, "HomeDashboard")
      .then(({ homeDashboard }) => {
        if (cancelled) return;
        setPosts(homeDashboard.posts);
        setUsers(homeDashboard.users);
        setRecommendations(homeDashboard.recommendations);
        setPostsPage(1);
        setHasMorePosts(homeDashboard.feedHasMore);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Failed to load dashboard:", error);
        setDashboardError(
          error instanceof GraphQLOperationError
            ? error.message
            : "Dashboard data could not be loaded. Please try again."
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingPosts(false);
      });
    return () => { cancelled = true; };
  }, [dashboardRefresh]);

  const sentinelRef = useRef(null);
  const loadingPostsRef = useRef(loadingPosts);
  const hasMorePostsRef = useRef(hasMorePosts);
  const loadMorePostsRef = useRef(null);

  useEffect(() => {
    loadingPostsRef.current = loadingPosts;
  }, [loadingPosts]);

  useEffect(() => {
    hasMorePostsRef.current = hasMorePosts;
  }, [hasMorePosts]);

  const fetchFilteredPosts = async (tab = feedTab, tag = activeTag) => {
    setLoadingPosts(true);
    setDashboardError("");
    try {
      const params = {
        group: activeGroup,
        page: 1,
        limit: 20,
      };
      if (tab !== "all") params.type = tab;
      if (tag) params.tag = tag;

      const res = await api.get("/posts", { params });
      const newPosts = res.data || [];
      setPosts(newPosts);
      setPostsPage(1);
      const hasMore =
        res.headers?.["x-has-more"] === "true" ||
        res.headers?.["X-Has-More"] === "true" ||
        (Array.isArray(newPosts) && newPosts.length === 20);
      setHasMorePosts(Boolean(hasMore));
    } catch (err) {
      console.error("Filter posts error:", err);
      setDashboardError("Failed to filter posts. Please try again.");
    } finally {
      setLoadingPosts(false);
    }
  };

  const handleTabChange = (newTab) => {
    setFeedTab(newTab);
    fetchFilteredPosts(newTab, activeTag);
  };

  const handleTagSelect = (tag) => {
    const nextTag = activeTag === tag ? "" : tag;
    setActiveTag(nextTag);
    fetchFilteredPosts(feedTab, nextTag);
  };

  const clearTagFilter = () => {
    setActiveTag("");
    fetchFilteredPosts(feedTab, "");
  };

  const handleNewPost = () => {
    fetchFilteredPosts(feedTab, activeTag);
    setShowPostModal(false);
  };

  const loadMorePosts = async () => {
    if (loadingPostsRef.current || !hasMorePostsRef.current) return;
    const nextPage = postsPage + 1;
    setLoadingPosts(true);
    try {
      const params = {
        group: activeGroup,
        page: nextPage,
        limit: 20,
      };
      if (feedTab !== "all") params.type = feedTab;
      if (activeTag) params.tag = activeTag;
      const res = await api.get("/posts", { params });
      const newPosts = res.data || [];
      if (newPosts.length > 0) {
        setPosts((current) => {
          const existingIds = new Set(current.map((p) => String(p._id || p.id)));
          const uniqueNewPosts = newPosts.filter(
            (p) => !existingIds.has(String(p._id || p.id))
          );
          return [...current, ...uniqueNewPosts];
        });
        setPostsPage(nextPage);
      }
      const hasMore =
        res.headers?.["x-has-more"] === "true" ||
        res.headers?.["X-Has-More"] === "true" ||
        (Array.isArray(newPosts) && newPosts.length === 20);
      setHasMorePosts(Boolean(hasMore));
    } catch (err) {
      console.error("Load more posts error:", err);
    } finally {
      setLoadingPosts(false);
    }
  };

  useEffect(() => {
    loadMorePostsRef.current = loadMorePosts;
  });

  // Infinite Scroll Trigger via IntersectionObserver
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && hasMorePostsRef.current && !loadingPostsRef.current) {
          loadMorePostsRef.current?.();
        }
      },
      {
        root: null,
        rootMargin: "350px",
        threshold: 0,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [posts.length, hasMorePosts]);

  // Window scroll fallback
  useEffect(() => {
    const handleScroll = () => {
      if (loadingPostsRef.current || !hasMorePostsRef.current) return;
      const scrollHeight = document.documentElement.scrollHeight;
      const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
      const clientHeight = document.documentElement.clientHeight;
      if (scrollTop + clientHeight >= scrollHeight - 350) {
        loadMorePostsRef.current?.();
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  const handleUpdatePost = (up) => setPosts((prev) => prev.map((p) => (p._id === up._id ? up : p)));
  const handleDeletePost = (postId) => setPosts((prev) => prev.filter((p) => p._id !== postId));

  const currentUserId = user?._id || user?.id;


  const handleFollow = async (id) => {
    if (!user) return;
    try {
      await api.post(`/users/follow/${id}`);
      setUsers((prev) =>
        prev.map((u) => {
          const uid = u._id || u.id;
          return String(uid) === String(id)
            ? { ...u, followers: [...(u.followers || []), currentUserId], isFollowing: true }
            : u;
        })
      );
      setRecommendations((prev) =>
        prev.map((u) => {
          const uid = u._id || u.id;
          return String(uid) === String(id)
            ? { ...u, followers: [...(u.followers || []), currentUserId], isFollowing: true }
            : u;
        })
      );
    } catch (err) {
      console.error("Follow error:", err);
    }
  };

  const handleUnfollow = async (id) => {
    if (!user) return;
    try {
      await api.post(`/users/unfollow/${id}`);
      setUsers((prev) =>
        prev.map((u) => {
          const uid = u._id || u.id;
          return String(uid) === String(id)
            ? { ...u, followers: (u.followers || []).filter((f) => String(f) !== String(currentUserId)), isFollowing: false }
            : u;
        })
      );
      setRecommendations((prev) =>
        prev.map((u) => {
          const uid = u._id || u.id;
          return String(uid) === String(id)
            ? { ...u, followers: (u.followers || []).filter((f) => String(f) !== String(currentUserId)), isFollowing: false }
            : u;
        })
      );
    } catch (err) {
      console.error("Unfollow error:", err);
    }
  };

  const filteredUsers = users.filter((u) => {
    const uId = u._id || u.id;
    const isSelf = uId === currentUserId || (user?.email && u.email?.toLowerCase() === user.email.toLowerCase());
    return !isSelf && (u.name || u.username || "").toLowerCase().includes(search.trim().toLowerCase());
  });

  const isFollowed = (person) =>
    person.isFollowing === true || (person.followers || []).map(String).includes(String(currentUserId));

  const renderPerson = (person, detail) => {
    const personId = person._id || person.id;
    return (
      <PersonRow
        key={personId}
        person={person}
        detail={detail}
        canFollow={Boolean(user)}
        following={isFollowed(person)}
        onToggle={() => (isFollowed(person) ? handleUnfollow(personId) : handleFollow(personId))}
        onNavigate={() => setPeopleOpen(false)}
      />
    );
  };

  const renderPost = (post) => {
    const originalPost = post.repostedPost || (
      post.repostedFrom && typeof post.repostedFrom === "object" ? post.repostedFrom : null
    );

    if (originalPost) {
      const reposter = post.author?.name || post.author?.username;
      return (
        <article className="cc-repost">
          <div className="cc-repost-by">
            <Repeat2 size={16} aria-hidden="true" />
            <Avatar src={post.author?.profileImage} name={reposter} size={26} />
            <span><strong>{reposter}</strong> reposted</span>
            <time dateTime={post.createdAt || undefined}>{formatDateTime(post.createdAt)}</time>
          </div>
          <PostCard
            post={originalPost}
            user={user}
            onUpdate={handleUpdatePost}
            onDelete={handleDeletePost}
            onTagClick={handleTagSelect}
            embedded
          />
        </article>
      );
    }
    return (
      <PostCard
        post={post}
        user={user}
        onUpdate={handleUpdatePost}
        onDelete={handleDeletePost}
        onTagClick={handleTagSelect}
        fullWidth={post.codeBlocks?.length > 0 && post.codeBlocks.some((cb) => cb.code?.length > 200)}
      />
    );
  };

  const firstLoad = loadingPosts && posts.length === 0;
  const loadingPeople = loadingPosts && recommendations.length === 0 && users.length === 0;
  const displayName = user?.name || user?.username || "";

  const peoplePanel = (
    <>
      {user && (
        <div className="cc-segment" role="group" aria-label="People list">
          <button type="button" aria-pressed={sidebarTab === "recommended"} onClick={() => setSidebarTab("recommended")}>Suggested</button>
          <button type="button" aria-pressed={sidebarTab === "all"} onClick={() => setSidebarTab("all")}>Everyone</button>
        </div>
      )}
      {sidebarTab === "all" && (
        <label className="cc-people-search">
          <Search size={15} aria-hidden="true" />
          <input type="search" aria-label="Search people" placeholder="Search people" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      )}
      <div className="cc-people-list">
        {loadingPeople ? (
          <PeerSkeleton count={5} />
        ) : sidebarTab === "recommended" ? (
          recommendations.length ? recommendations.map((p) => renderPerson(p, p.recommendationReason)) : <p className="cc-empty">No suggestions right now. Follow a few people to get some.</p>
        ) : (
          filteredUsers.length ? filteredUsers.map((p) => renderPerson(p)) : <p className="cc-empty">No one matches that name.</p>
        )}
      </div>
    </>
  );

  return (
    <div id="dashboard-page" className="cc-shell">
      {user ? (
        <PageHero
          kind="community"
          title={`Welcome back, ${displayName.split(" ")[0]}`}
          description="See what your campus is building, or pick up where you left off."
          actions={
            <>
              <Button asChild><Link to="/courses">Continue learning</Link></Button>
              <Button asChild variant="outline"><Link to="/coding">Practice coding</Link></Button>
            </>
          }
        />
      ) : (
        <section className="cc-landing">
          <div className="cc-landing-copy">
            <h1>Learn to code with your whole campus.</h1>
            <p>Take structured courses, solve problems in the browser, sit timed exams and book live sessions with mentors.</p>
            <div className="cc-hero-actions">
              <Button asChild size="lg"><Link to="/signup">Create a free account</Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/login">Log in</Link></Button>
            </div>
          </div>
          <SceneMount kind="code" zoom={0.95} className="cc-landing-scene" />
        </section>
      )}

      <div className="cc-home">
        <aside className="cc-home-side">
          {user ? (
            <div className="cc-panel cc-me" data-tilt>
              <div className="cc-me-banner" style={user.bannerImage ? { backgroundImage: `url(${user.bannerImage})` } : undefined} />
              <Avatar src={user.profileImage} name={displayName} size={84} className="cc-me-avatar" />
              <h2>{displayName}</h2>
              <p>@{user.username}</p>
              <dl>
                <div><dt>Followers</dt><dd>{followerCount ?? (user.followers || []).length}</dd></div>
                <div><dt>Role</dt><dd>{(user.role || "user").replaceAll("_", " ")}</dd></div>
              </dl>
              <Button asChild variant="outline" className="tw:mx-4 tw:mb-4"><Link to="/profile">View profile</Link></Button>
            </div>
          ) : null}
          <nav className="cc-panel cc-jump" aria-label="Sections">
            {SECTIONS.map(({ to, label, detail, icon: Icon, tone }) => (
              <Link key={to} to={to} style={{ "--tone": `var(${tone})` }}>
                <span>{React.createElement(Icon, { size: 18, "aria-hidden": true })}</span>
                <div><strong>{label}</strong><small>{detail}</small></div>
              </Link>
            ))}
          </nav>
        </aside>

        <section className="cc-home-feed" aria-label="Community feed">
          {dashboardError && (
            <div className="alert alert-danger d-flex align-items-center justify-content-between" role="alert">
              <span>{dashboardError}</span>
              <Button variant="outline" size="sm" className="tw:ml-3" onClick={() => setDashboardRefresh((value) => value + 1)}>Retry</Button>
            </div>
          )}

          {user && (
            <div className="cc-panel cc-compose">
              <div className="cc-compose-top">
                <Avatar src={user.profileImage} name={displayName} size={44} />
                <button type="button" className="cc-compose-field" onClick={() => setShowPostModal(true)}>Share something</button>
              </div>
              <div className="cc-compose-kinds">
                {COMPOSE_KINDS.map(({ label, icon: Icon, tone }) => (
                  <button key={label} type="button" onClick={() => setShowPostModal(true)}>
                    {React.createElement(Icon, { size: 16, color: `var(${tone})`, "aria-hidden": true })} {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="cc-feed-tabs" role="group" aria-label="Filter posts">
            {FEED_TABS.filter((tab) => user || !tab.membersOnly).map(({ id, label, icon: Icon }) => {
              const active = feedTab === id;
              return (
                <button key={id} type="button" aria-pressed={active} onClick={() => handleTabChange(id)}>
                  {active && <TabFill layoutId="cc-feed-tab" className="cc-feed-tab-fill" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                  {React.createElement(Icon, { size: 15, "aria-hidden": true })}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {activeTag && (
            <button type="button" className="cc-tag-filter" onClick={clearTagFilter} title="Clear tag filter">
              #{activeTag} <X size={14} aria-hidden="true" />
            </button>
          )}

          {firstLoad && <FeedSkeleton count={3} />}

          {!loadingPosts && posts.length === 0 && !dashboardError && (
            <div className="cc-panel cc-empty">
              <strong>No posts here yet.</strong>
              <div>{user ? "Share a snippet, a question or a poll to start things off." : "Log in to start the conversation."}</div>
            </div>
          )}

          <div className="cc-stagger">
            {posts.map((post) => <div key={post._id || post.id} className="cc-feed-item">{renderPost(post)}</div>)}
          </div>

          <div ref={sentinelRef} className="tw:py-2">
            {loadingPosts && posts.length > 0 && <PostSkeleton variant="standard" />}
            {!loadingPosts && !hasMorePosts && posts.length > 0 && <p className="cc-empty">You’re all caught up.</p>}
          </div>
        </section>

        <aside className="cc-home-people cc-panel" aria-label="People">{peoplePanel}</aside>
      </div>

      <PostFormModal show={showPostModal} onClose={() => setShowPostModal(false)} onPost={handleNewPost} />

      <Button size="icon" className="cc-people-fab tw:min-[1181px]:hidden" aria-label="Find people" onClick={() => setPeopleOpen(true)}>
        <UsersRound size={20} />
      </Button>
      <Dialog open={peopleOpen} onOpenChange={setPeopleOpen}>
        <DialogContent side="right">
          <div className="cc-panel-head">
            <DialogTitle className="tw:m-0 tw:text-lg tw:font-bold">People</DialogTitle>
            <DialogClose asChild><Button variant="ghost" size="icon" aria-label="Close"><X size={18} /></Button></DialogClose>
          </div>
          <DialogDescription className="visually-hidden">Find and follow people on Code Campus</DialogDescription>
          {peoplePanel}
        </DialogContent>
      </Dialog>
    </div>
  );
}
