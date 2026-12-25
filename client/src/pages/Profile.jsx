import { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowRight, FaBookOpen, FaCamera, FaChartLine, FaCode, FaEdit, FaFlask, FaGraduationCap, FaSave, FaShieldAlt, FaTrash, FaTimes, FaUsers, FaAward, FaNetworkWired } from "react-icons/fa";
import { Bar, Line } from "react-chartjs-2";
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend } from "chart.js";
import { AuthContext } from "../contexts/AuthContext";
import api from "../api/api";
import { getSupabaseSession, supabaseAuth } from "../api/supabaseAuth";
import { executeGraphQL } from "../graphql/client";
import { MY_PROFILE_PAGE_QUERY } from "../graphql/profile/documents";
import { optimizedImageUrl } from "../utils/imageUrl";
import { formatDateTime } from "../utils/formatDateTime";
import CourseCertificate from "../components/CourseCertificate";
import MfaSettings from "../components/MfaSettings";
import { ProfileSkeleton } from "../components/skeletons/ProfileSkeleton";
import "./Profile.css";
import "./ProfileContributions.css";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend);

const DEFAULT_AVATAR = "https://static.vecteezy.com/system/resources/previews/018/742/015/original/minimal-profile-account-symbol-user-interface-theme-3d-icon-rendering-illustration-isolated-in-transparent-background-png.png";

export default function Profile() {
  const { user, setUser } = useContext(AuthContext);
  const [enrollments, setEnrollments] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [solvedProblems, setSolvedProblems] = useState([]);
  const [codingSubmissions, setCodingSubmissions] = useState([]);
  const [profileImage, setProfileImage] = useState(user?.profileImage);
  const [bannerImage, setBannerImage] = useState(user?.bannerImage || "");
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedBannerFile, setSelectedBannerFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [posts, setPosts] = useState([]);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [networkTab, setNetworkTab] = useState("followers");
  const [profileDraft, setProfileDraft] = useState({ name: "", college: "", degree: "", yearOfPassing: "" });
  const [passwordDraft, setPasswordDraft] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [changingPassword, setChangingPassword] = useState(false);
  const [editingPostId, setEditingPostId] = useState(null);
  const [editText, setEditText] = useState("");
  const [editCodeBlocks, setEditCodeBlocks] = useState([]);
  const [editImages, setEditImages] = useState([]);
  const [refresh, setRefresh] = useState(false);
  const [activeCertificate, setActiveCertificate] = useState(null);
  const [loadingCert, setLoadingCert] = useState(false);
  const [graphStats, setGraphStats] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [codingProblems, setCodingProblems] = useState([]);
  const [langMetricMode, setLangMetricMode] = useState("accepted"); // "accepted" | "all"

  useEffect(() => {
    if (!user) return;
    setProfileImage(user.profileImage || "");
    setBannerImage(user.bannerImage || "");
    setProfileDraft({ name: user.name || "", college: user.college || "", degree: user.degree || "", yearOfPassing: user.yearOfPassing || "" });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const userId = user._id || user.id;
    let active = true;
    setLoadingProfile(true);
    executeGraphQL(MY_PROFILE_PAGE_QUERY, { id: String(userId), first: 20 }, "MyProfilePage")
      .then(({ myProfilePage }) => {
        if (!active || !myProfilePage) return;
        const learning = myProfilePage.learning || {};
        const submissions = learning.codingSubmissions || [];
        setEnrollments(learning.enrollments || []);
        setAttempts(learning.attempts || []);
        if (submissions.length > 0) {
          setCodingSubmissions(submissions);
        }
        const accepted = submissions
          .filter((submission) => submission.result === "Accepted")
          .map((submission) => submission.problem);
        setSolvedProblems([...new Set(accepted)]);
        setPosts(myProfilePage.posts || []);
        setFollowers(myProfilePage.profile?.followers || []);
        setFollowing(myProfilePage.profile?.following || []);
        setGraphStats(myProfilePage.social?.stats || null);
      })
      .catch((error) => {
        if (active) console.error("Failed to load profile data:", error);
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    // Fetch attempts, enrollments, coding submissions, and problem catalog directly
    // This ensures data loads reliably even if GraphQL experiences downstream timeouts
    Promise.all([
      api.get("/attempts/my").catch(() => ({ data: [] })),
      api.get("/enrollments/my").catch(() => ({ data: [] })),
      api.get("/coding/submissions/my").catch(() => ({ data: [] })),
      api.get("/coding/problems").catch(() => ({ data: [] })),
      api.get(`/posts/user/${encodeURIComponent(userId)}`).catch(() => ({ data: [] })),
      api.get(`/social/stats/${encodeURIComponent(userId)}`).catch(() => ({ data: null })),
    ]).then(([attRes, enrRes, subsRes, probsRes, postsRes, statsRes]) => {
      if (!active) return;
      if (Array.isArray(attRes?.data) && attRes.data.length > 0) {
        setAttempts(attRes.data);
      }
      if (Array.isArray(enrRes?.data) && enrRes.data.length > 0) {
        setEnrollments(enrRes.data);
      }
      if (Array.isArray(subsRes?.data) && subsRes.data.length > 0) {
        setCodingSubmissions(subsRes.data);
        const acceptedIds = subsRes.data
          .filter((s) => s.result === "Accepted")
          .map((s) => String(s.problem?._id || s.problem?.id || s.problem));
        setSolvedProblems([...new Set(acceptedIds)]);
      }
      if (Array.isArray(probsRes?.data) && probsRes.data.length > 0) {
        setCodingProblems(probsRes.data);
      }
      if (Array.isArray(postsRes?.data) && postsRes.data.length > 0) {
        setPosts(postsRes.data);
      }
      if (statsRes?.data) {
        setGraphStats(statsRes.data);
      }
    });

    return () => {
      active = false;
    };
  }, [user, refresh]);

  const examMetrics = useMemo(() => {
    // Resolve total from direct field OR from the nested exam's question count
    const getTotal = (attempt) =>
      Number(attempt.total) ||
      (Array.isArray(attempt.exam?.questions) ? attempt.exam.questions.length : 0);
    const scored = attempts.filter((attempt) => getTotal(attempt) > 0);
    const totalScore = scored.reduce((sum, attempt) => sum + Number(attempt.score || 0), 0);
    const totalPossible = scored.reduce((sum, attempt) => sum + getTotal(attempt), 0);
    const passCount = scored.filter((attempt) => Number(attempt.score || 0) >= getTotal(attempt) * 0.4).length;
    return { average: totalPossible ? Math.round((totalScore / totalPossible) * 100) : 0, passRate: scored.length ? Math.round((passCount / scored.length) * 100) : 0 };
  }, [attempts]);

  const examChartData = useMemo(() => {
    const getTotal = (attempt) =>
      Number(attempt.total) ||
      (Array.isArray(attempt.exam?.questions) ? attempt.exam.questions.length : 0);
    const sorted = [...attempts]
      .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
      .slice(-20); // Show latest 20 attempts max
    return {
      labels: sorted.map((attempt, index) => {
        const date = attempt.createdAt
          ? new Date(attempt.createdAt).toLocaleDateString()
          : `Attempt ${index + 1}`;
        return date;
      }),
      datasets: [
        {
          label: "Score %",
          data: sorted.map((attempt) => {
            const total = getTotal(attempt);
            return total > 0 ? Math.round((Number(attempt.score || 0) / total) * 100) : 0;
          }),
          borderColor: "#6366f1",
          backgroundColor: "rgba(99,102,241,0.12)",
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointBackgroundColor: "#6366f1",
        },
      ],
    };
  }, [attempts]);

  // Problem map for fast ID lookup
  const problemMap = useMemo(() => {
    const map = {};
    codingProblems.forEach((p) => {
      const pid = String(p?._id || p?.id || "");
      if (pid) map[pid] = p;
    });
    return map;
  }, [codingProblems]);

  // Language Breakdown Analytics
  const codingLanguageStats = useMemo(() => {
    const counts = {};
    const acceptedOnly = langMetricMode === "accepted";
    const relevantSubs = acceptedOnly
      ? codingSubmissions.filter((s) => s.result === "Accepted")
      : codingSubmissions;

    relevantSubs.forEach((sub) => {
      const rawLang = String(sub.language || "other").trim().toLowerCase();
      const normLang =
        rawLang === "python3"
          ? "python"
          : rawLang === "c++"
            ? "cpp"
            : rawLang || "other";
      counts[normLang] = (counts[normLang] || 0) + 1;
    });

    const LANG_DISPLAY = {
      javascript: { label: "JavaScript", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.85)" },
      python: { label: "Python", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.85)" },
      cpp: { label: "C++", color: "#6366f1", bg: "rgba(99, 102, 241, 0.85)" },
      java: { label: "Java", color: "#f97316", bg: "rgba(249, 115, 22, 0.85)" },
      c: { label: "C", color: "#06b6d4", bg: "rgba(6, 182, 212, 0.85)" },
      go: { label: "Go", color: "#14b8a6", bg: "rgba(20, 184, 166, 0.85)" },
      other: { label: "Other", color: "#a855f7", bg: "rgba(168, 85, 247, 0.85)" },
    };

    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const totalCount = entries.reduce((sum, [, count]) => sum + count, 0);

    const labels = entries.map(([key]) => LANG_DISPLAY[key]?.label || key.toUpperCase());
    const data = entries.map(([, count]) => count);
    const backgroundColors = entries.map(([key]) => LANG_DISPLAY[key]?.bg || "rgba(168, 85, 247, 0.85)");
    const borderColors = entries.map(([key]) => LANG_DISPLAY[key]?.color || "#a855f7");

    const badges = entries.map(([key, count]) => ({
      key,
      label: LANG_DISPLAY[key]?.label || key.toUpperCase(),
      color: LANG_DISPLAY[key]?.color || "#a855f7",
      count,
      percent: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0,
    }));

    return {
      totalCount,
      badges,
      chartData: {
        labels: labels.length ? labels : ["No data"],
        datasets: [
          {
            label: acceptedOnly ? "Problems Solved" : "Submissions",
            data: data.length ? data : [0],
            backgroundColor: backgroundColors.length ? backgroundColors : ["rgba(100, 116, 139, 0.4)"],
            borderColor: borderColors.length ? borderColors : ["#64748b"],
            borderWidth: 1,
            borderRadius: 6,
          },
        ],
      },
    };
  }, [codingSubmissions, langMetricMode]);

  // Difficulty Analysis (Basic, Easy, Medium, Hard)
  const codingDifficultyStats = useMemo(() => {
    const DIFF_CONFIG = {
      Basic: { color: "#38bdf8", bg: "rgba(56, 189, 248, 0.85)", lightBg: "rgba(56, 189, 248, 0.12)" },
      Easy: { color: "#10b981", bg: "rgba(16, 185, 129, 0.85)", lightBg: "rgba(16, 185, 129, 0.12)" },
      Medium: { color: "#f59e0b", bg: "rgba(245, 158, 11, 0.85)", lightBg: "rgba(245, 158, 11, 0.12)" },
      Hard: { color: "#ef4444", bg: "rgba(239, 68, 68, 0.85)", lightBg: "rgba(239, 68, 68, 0.12)" },
    };

    const diffKeys = ["Basic", "Easy", "Medium", "Hard"];
    const totalByDiff = { Basic: 0, Easy: 0, Medium: 0, Hard: 0 };
    const solvedSetByDiff = {
      Basic: new Set(),
      Easy: new Set(),
      Medium: new Set(),
      Hard: new Set(),
    };
    const attemptedSetByDiff = {
      Basic: new Set(),
      Easy: new Set(),
      Medium: new Set(),
      Hard: new Set(),
    };

    codingProblems.forEach((p) => {
      const raw = String(p.difficulty || "Easy").trim();
      const norm = diffKeys.find((k) => k.toLowerCase() === raw.toLowerCase()) || "Easy";
      totalByDiff[norm] = (totalByDiff[norm] || 0) + 1;
    });

    codingSubmissions.forEach((sub) => {
      const pId = String(sub.problem?._id || sub.problem?.id || sub.problem || "");
      const prob = problemMap[pId] || sub.problem;
      const raw = String(prob?.difficulty || "Easy").trim();
      const norm = diffKeys.find((k) => k.toLowerCase() === raw.toLowerCase()) || "Easy";

      if (pId) {
        attemptedSetByDiff[norm]?.add(pId);
        if (sub.result === "Accepted") {
          solvedSetByDiff[norm]?.add(pId);
        }
      }
    });

    const cards = diffKeys.map((diff) => {
      const solved = solvedSetByDiff[diff]?.size || 0;
      const attempted = attemptedSetByDiff[diff]?.size || 0;
      const total = totalByDiff[diff] || 0;
      const percent = total > 0 ? Math.round((solved / total) * 100) : 0;
      return {
        diff,
        solved,
        attempted,
        total,
        percent,
        config: DIFF_CONFIG[diff],
      };
    });

    const totalSolved = Object.values(solvedSetByDiff).reduce((sum, set) => sum + set.size, 0);

    const chartData = {
      labels: diffKeys,
      datasets: [
        {
          label: "Solved by You",
          data: diffKeys.map((k) => solvedSetByDiff[k]?.size || 0),
          backgroundColor: diffKeys.map((k) => DIFF_CONFIG[k].bg),
          borderColor: diffKeys.map((k) => DIFF_CONFIG[k].color),
          borderWidth: 1,
          borderRadius: 6,
        },
        {
          label: "Catalog Total",
          data: diffKeys.map((k) => totalByDiff[k] || 0),
          backgroundColor: "rgba(148, 163, 184, 0.22)",
          borderColor: "rgba(148, 163, 184, 0.4)",
          borderWidth: 1,
          borderRadius: 6,
        },
      ],
    };

    return {
      totalSolved,
      cards,
      chartData,
    };
  }, [codingSubmissions, codingProblems, problemMap]);

  const langChartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#1e293b",
        titleColor: "#f8fafc",
        bodyColor: "#f8fafc",
        padding: 10,
        cornerRadius: 6,
      },
    },
    scales: {
      x: {
        ticks: { color: "#64748b", font: { size: 11, weight: "600" } },
        grid: { display: false },
      },
      y: {
        ticks: { color: "#64748b", precision: 0, font: { size: 11 } },
        grid: { color: "rgba(148, 163, 184, 0.12)" },
        beginAtZero: true,
      },
    },
  }), []);

  const diffChartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        labels: { color: "#64748b", boxWidth: 12, font: { size: 11, weight: "600" } },
      },
      tooltip: {
        backgroundColor: "#1e293b",
        titleColor: "#f8fafc",
        bodyColor: "#f8fafc",
        padding: 10,
        cornerRadius: 6,
      },
    },
    scales: {
      x: {
        ticks: { color: "#64748b", font: { size: 11, weight: "600" } },
        grid: { display: false },
      },
      y: {
        ticks: { color: "#64748b", precision: 0, font: { size: 11 } },
        grid: { color: "rgba(148, 163, 184, 0.12)" },
        beginAtZero: true,
      },
    },
  }), []);

  const profileStats = [
    { label: "Enrolled courses", value: enrollments.length, icon: FaBookOpen, tone: "blue" },
    { label: "Problems solved", value: solvedProblems.length, icon: FaCode, tone: "green" },
    { label: "Exam attempts", value: attempts.length, icon: FaFlask, tone: "orange" },
    { label: "Followers", value: followers.length, icon: FaUsers, tone: "purple" },
  ];


  const handleFileSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setProfileImage(URL.createObjectURL(file));
  };

  const handleImageUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setUploadProgress(0);
    const formData = new FormData();
    formData.append("profileImage", selectedFile);
    try {
      const response = await api.post("/auth/profile-image", formData, { onUploadProgress: (event) => event.total && setUploadProgress(Math.min(99, Math.round((event.loaded * 100) / event.total))) });
      setUploadProgress(100);
      setProfileImage(response.data.profileImage);
      setUser?.({ ...user, profileImage: response.data.profileImage });
      setSelectedFile(null);
    } catch (error) {
      alert(error.response?.data?.error || "Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleBannerSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSelectedBannerFile(file);
    setBannerImage(URL.createObjectURL(file));
  };

  const handleBannerUpload = async () => {
    if (!selectedBannerFile) return;
    setUploadingBanner(true);
    const formData = new FormData();
    formData.append("bannerImage", selectedBannerFile);
    try {
      const response = await api.post("/auth/banner-image", formData);
      setBannerImage(response.data.bannerImage);
      setUser?.({ ...user, bannerImage: response.data.bannerImage });
      setSelectedBannerFile(null);
    } catch (error) {
      alert(error.response?.data?.error || "Banner upload failed");
    } finally {
      setUploadingBanner(false);
    }
  };

  const saveProfile = async () => {
    try {
      const response = await api.put("/users/profile", profileDraft);
      setUser?.({ ...user, ...(response.data.user || profileDraft) });
      setEditingProfile(false);
    } catch (error) {
      alert(error.response?.data?.error || "Could not update profile");
    }
  };

  const changePassword = async () => {
    if (passwordDraft.newPassword !== passwordDraft.confirmPassword) {
      alert("New password and confirmation do not match");
      return;
    }
    if (passwordDraft.newPassword.length < 8) {
      alert("New password must be at least 8 characters");
      return;
    }
    setChangingPassword(true);
    try {
      if (getSupabaseSession()?.access_token) {
        await supabaseAuth("update-password", { password: passwordDraft.newPassword });
      }
      await api.put("/auth/password", {
        currentPassword: passwordDraft.currentPassword,
        newPassword: passwordDraft.newPassword,
      });
      alert("Password updated successfully");
      setPasswordDraft({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (error) {
      alert(error.response?.data?.message || "Could not update password");
    } finally {
      setChangingPassword(false);
    }
  };

  const startEdit = (post) => { setEditingPostId(post._id); setEditText(post.text || ""); setEditCodeBlocks(post.codeBlocks || []); setEditImages(post.images || []); };
  const handleEditCodeChange = (index, field, value) => setEditCodeBlocks((current) => current.map((block, i) => i === index ? { ...block, [field]: value } : block));
  const saveEdit = async (postId) => {
    const data = new FormData();
    data.append("text", editText);
    data.append("codeBlocks", JSON.stringify(editCodeBlocks));
    editImages.forEach((image) => { if (image instanceof File) data.append("images", image); });
    try {
      const response = await api.put(`/posts/${postId}`, data);
      setPosts((current) => current.map((post) => post._id === postId ? response.data : post));
      setEditingPostId(null);
    } catch (error) {
      alert(error.response?.data?.error || "Could not save post");
    }
  };
  const deletePost = async (postId) => {
    if (!window.confirm("Delete this post?")) return;
    await api.delete(`/posts/${postId}`);
    setPosts((current) => current.filter((post) => post._id !== postId));
  };
  const handleFollow = async (personId) => { await api.post(`/users/follow/${personId}`); setRefresh((value) => !value); };
  const handleUnfollow = async (personId) => { await api.post(`/users/unfollow/${personId}`); setRefresh((value) => !value); };

  const courseProgress = (enrollment) => Math.min(100, Math.max(0, Number(enrollment.progress ?? enrollment.progressPercentage ?? enrollment.course?.progress ?? 0)));

  const openCertificate = async (enrollment) => {
    const isCeo = (n) => n && String(n).trim().toLowerCase() === "malay maity";
    const resolvedStudent =
      enrollment.certificateRecipientName && !isCeo(enrollment.certificateRecipientName)
        ? enrollment.certificateRecipientName
        : user?.name && !isCeo(user.name)
          ? user.name
          : user?.username && !isCeo(user.username)
            ? user.username
            : "Student Name";

    if (enrollment.certificateNumber) {
      setActiveCertificate({
        certificateNumber: enrollment.certificateNumber,
        certificateIssuedAt: enrollment.certificateIssuedAt,
        studentName: resolvedStudent,
        courseTitle: enrollment.course?.title || "Course",
        ceoName: enrollment.certificateCeoName || "Malay Maity",
        ceoTitle: "Founder & CEO, Code Campus",
        instructorName: "Rahul Sen",
        instructorTitle: "Course Instructor",
        enrollmentId: enrollment._id,
      });
      return;
    }

    setLoadingCert(true);
    try {
      const res = await api.post(`/enrollments/${enrollment._id}/certificate`, {
        studentName: resolvedStudent,
      });
      setActiveCertificate(res.data);
    } catch (err) {
      alert(err.response?.data?.error || "Could not generate certificate");
    } finally {
      setLoadingCert(false);
    }
  };
  const contributionData = useMemo(() => {
    const toLocalDateKey = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };
    const counts = new Map();
    codingSubmissions.forEach((submission) => {
      const timestamp = submission.createdAt || submission.submittedAt || submission.updatedAt;
      const date = timestamp ? new Date(timestamp) : null;
      if (!date || Number.isNaN(date.getTime())) return;
      const key = toLocalDateKey(date);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    enrollments.forEach((enrollment) => {
      if (Number(enrollment.progress) <= 0) return;
      // Active learning should appear in the current contribution window. Once
      // a course is fully complete, preserve the actual completion date.
      const activityDate = Number(enrollment.progress) === 100
        ? enrollment.completedAt || enrollment.updatedAt || enrollment.enrolledAt
        : new Date();
      if (!activityDate) return;
      const key = toLocalDateKey(new Date(activityDate));
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const end = new Date();
    end.setHours(0, 0, 0, 0);
    const cells = Array.from({ length: 364 }, (_, index) => {
      const date = new Date(end);
      date.setDate(end.getDate() - (363 - index));
      const key = toLocalDateKey(date);
      return { key, date, count: counts.get(key) || 0 };
    });
    const max = Math.max(...cells.map((cell) => cell.count), 0);
    let currentStreak = 0;
    for (let index = cells.length - 1; index >= 0 && cells[index].count > 0; index -= 1) currentStreak += 1;
    return { cells, max, total: codingSubmissions.length, activeDays: cells.filter((cell) => cell.count > 0).length, currentStreak };
  }, [codingSubmissions, enrollments]);

  if (loadingProfile && !enrollments.length && !attempts.length && !posts.length) {
    return <ProfileSkeleton />;
  }

  return (
    <div className="cc-profile-shell">
      <div className="cc-profile-heading"><div><span className="cc-profile-eyebrow">Code Campus identity</span><h1>My professional profile</h1><p>Track your learning, coding activity, assessments, and community presence.</p></div><Link className="cc-profile-action" to="/courses"><FaGraduationCap /> Explore learning</Link></div>
      <div className="cc-profile-layout">
        <aside className="cc-profile-sidebar">
          <section className="cc-profile-identity cc-profile-card">
            <div className="cc-profile-cover" style={bannerImage ? { backgroundImage: `url(${bannerImage})` } : undefined}><label htmlFor="banner-upload" className="cc-profile-banner-action" title="Change cover photo">Change cover</label><input id="banner-upload" type="file" accept="image/*" onChange={handleBannerSelect} disabled={uploadingBanner} />{selectedBannerFile && <button className="cc-profile-banner-save" onClick={handleBannerUpload} disabled={uploadingBanner}>{uploadingBanner ? "Uploading..." : "Save cover"}</button>}</div>
            <div className="cc-profile-avatar-wrap"><img className="cc-profile-avatar" src={optimizedImageUrl(profileImage || DEFAULT_AVATAR, 400)} alt="Profile" /><label htmlFor="profile-upload" className="cc-profile-camera" title="Change profile photo"><FaCamera /></label><input id="profile-upload" type="file" accept="image/*" onChange={handleFileSelect} disabled={uploading} /></div>
            <div className="cc-profile-identity-body"><h2>{user?.name || user?.username}</h2><span className="cc-profile-handle">@{user?.username}</span><span className="cc-profile-email">{user?.email}</span><div className="cc-profile-role">{user?.role || "Student"}</div><p>{user?.bio || "Build your professional learning identity across courses, exams, and coding practice."}</p>
              {selectedFile && <div className="cc-profile-upload"><div><span>{uploading ? "Uploading photo" : "Photo ready"}</span><strong>{uploadProgress}%</strong></div><div className="cc-profile-progress"><i style={{ width: `${Math.max(uploadProgress, selectedFile ? 8 : 0)}%` }} /></div><button onClick={handleImageUpload} disabled={uploading}>{uploading ? "Uploading…" : "Update photo"}</button></div>}
              <div className="cc-profile-actions"><button onClick={() => setEditingProfile(true)}><FaEdit /> Edit profile</button><button onClick={() => setShowAnalytics((value) => !value)}><FaChartLine /> {showAnalytics ? "Hide analytics" : "Analytics"}</button></div>
            </div>
          </section>
          <section className="cc-profile-card cc-profile-mfa-card">
            <div className="cc-profile-section-title"><div><h2><FaShieldAlt /> Account security</h2><span>Protect sign-ins with a second factor</span></div><Link to="/account/security">Full view <FaArrowRight /></Link></div>
            <MfaSettings />
          </section>
          <section className="cc-profile-card cc-profile-specialties"><div className="cc-profile-section-title"><h2>Verified specialties</h2><span>Learning signals</span></div><div className="cc-profile-tags"><span><FaCode /> Problem solving</span><span><FaBookOpen /> {user?.degree || "Technical learning"}</span><span><FaShieldAlt /> {user?.role || "Learner"}</span><span><FaGraduationCap /> {user?.college || "Code Campus"}</span></div></section>
          <section className="cc-profile-card" style={{ marginTop: "1rem" }}>
            <div className="cc-profile-section-title">
              <h2>Campus Graph Reach</h2>
              <span>Social &amp; Academic Network</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginTop: "10px" }}>
              <div style={{ background: "#f8fafc", padding: "12px 10px", borderRadius: "8px", border: "1px solid #e2e8f0", textAlign: "center" }}>
                <div style={{ fontSize: "1.25rem", fontWeight: 800, color: "#2563eb" }}>
                  {graphStats?.secondDegreeReach || (followers.length * 2)}
                </div>
                <div style={{ fontSize: "0.72rem", color: "#64748b", fontWeight: 600 }}>2nd Degree Reach</div>
              </div>
              <div style={{ background: "#f8fafc", padding: "12px 10px", borderRadius: "8px", border: "1px solid #e2e8f0", textAlign: "center" }}>
                <div style={{ fontSize: "1.25rem", fontWeight: 800, color: "#ec4899" }}>
                  {graphStats?.influenceScore || Math.min(100, Math.max(10, (followers.length + following.length) * 8))}/100
                </div>
                <div style={{ fontSize: "0.72rem", color: "#64748b", fontWeight: 600 }}>Network Influence</div>
              </div>
            </div>
          </section>
          <section className="cc-profile-card cc-profile-network"><div className="cc-profile-tabs"><button className={networkTab === "followers" ? "active" : ""} onClick={() => setNetworkTab("followers")}>Followers ({followers.length})</button><button className={networkTab === "following" ? "active" : ""} onClick={() => setNetworkTab("following")}>Following ({following.length})</button></div><div className="cc-profile-people">{(networkTab === "followers" ? followers : following).map((person) => { const personId = person._id || person.id; const isFollowing = following.some((item) => String(item._id || item.id) === String(personId)); return <div key={personId}><img src={optimizedImageUrl(person.profileImage || DEFAULT_AVATAR, 80)} alt="" /><Link to={`/profile/${personId}`}>{person.name || person.username}</Link><button onClick={() => (isFollowing ? handleUnfollow(personId) : handleFollow(personId))}>{isFollowing ? "Following" : "Follow back"}</button></div>; })}</div>{!(networkTab === "followers" ? followers : following).length && <p className="cc-profile-muted">{networkTab === "followers" ? "You do not have any followers yet." : "You are not following anyone yet."}</p>}</section>
        </aside>

        <main className="cc-profile-main">
          <section className="cc-profile-card cc-profile-metrics"><div className="cc-profile-section-title"><div><h2>Engineering performance &amp; learning metrics</h2><span>Updated from your Code Campus activity</span></div><span className="cc-live-status"><i /> Live profile</span></div><div className="cc-profile-stat-grid">{profileStats.map((stat) => { const StatIcon = stat.icon; return <div className={`cc-profile-stat ${stat.tone}`} key={stat.label}><StatIcon /><small>{stat.label}</small><strong>{stat.value}</strong><span>{stat.label === "Exam attempts" ? `${examMetrics.passRate}% pass rate` : stat.label === "Problems solved" ? "Accepted solutions" : "Active records"}</span></div>; })}</div><div className="cc-profile-quality"><div><span>Assessment quality</span><strong>{examMetrics.average ? `${examMetrics.average}% average score` : "Build your first score"}</strong></div><div className="cc-profile-quality-track"><i style={{ width: `${examMetrics.average}%` }} /></div></div></section>

          <section className="cc-profile-card cc-profile-exams">
            <div className="cc-profile-section-title">
              <div><h2>Exam results</h2><span>Your submitted exams, scores, and percentages</span></div>
              <Link to="/my-attempts">View all <FaArrowRight /></Link>
            </div>
            {attempts.length === 0 ? (
              <div className="cc-profile-empty"><FaFlask /><span>No exam results yet. Completed exams will appear here.</span><Link to="/exams">Browse exams</Link></div>
            ) : (
              <div className="cc-profile-exam-list">
                {attempts.slice(0, 8).map((attempt, index) => {
                  const total = Number(attempt.total) || (Array.isArray(attempt.exam?.questions) ? attempt.exam.questions.length : 0);
                  const score = Number(attempt.score) || 0;
                  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
                  return (
                    <div className="cc-profile-exam-row" key={attempt._id || attempt.id || index}>
                      <div className="cc-profile-exam-info">
                        <strong>{attempt.exam?.title || "Exam"}</strong>
                        <span>{attempt.createdAt ? formatDateTime(attempt.createdAt) : "Submitted exam"}</span>
                      </div>
                      <div className="cc-profile-exam-score"><strong>{score}{total > 0 ? ` / ${total}` : " pts"}</strong><span>{percentage}%</span></div>
                      <div className="cc-profile-exam-bar" aria-label={`${percentage}% score`}><i style={{ width: `${Math.min(100, percentage)}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="cc-profile-exam-note">Scores show points earned and the percentage of available points on each submitted exam.</p>
          </section>

          <section className="cc-profile-card cc-profile-certificates">
            <div className="cc-profile-section-title">
              <div><h2>Certificates</h2><span>Your course completion certificates</span></div>
            </div>
            {enrollments.filter((enrollment) => enrollment.certificateNumber || courseProgress(enrollment) === 100).length === 0 ? (
              <div className="cc-profile-empty"><FaAward /><span>Complete a course to earn a certificate and see it here.</span><Link to="/courses">Explore courses</Link></div>
            ) : (
              <div className="cc-profile-certificate-grid">
                {enrollments.filter((enrollment) => enrollment.certificateNumber || courseProgress(enrollment) === 100).map((enrollment) => (
                  <button type="button" className="cc-profile-certificate" key={enrollment._id} onClick={() => openCertificate(enrollment)} disabled={loadingCert}>
                    <span className="cc-profile-certificate-preview" aria-hidden="true">
                      <FaAward />
                      <small>COURSE COMPLETION</small>
                      <strong>{enrollment.course?.title || "Completed course"}</strong>
                      <i />
                    </span>
                    <span className="cc-profile-certificate-title">{enrollment.course?.title || "Completed course"}</span>
                    <span className="cc-profile-certificate-action">View certificate <FaArrowRight /></span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="cc-profile-card cc-profile-contributions"><div className="cc-profile-section-title"><div><h2>Learning &amp; coding contributions</h2><span>Course progress and coding activity over the last 12 months</span></div><span className="cc-live-status"><i /> Activity tracked</span></div><div className="cc-contribution-summary"><div><strong>{contributionData.total + enrollments.filter((enrollment) => Number(enrollment.progress) > 0).length}</strong><span>Total contributions</span></div><div><strong>{contributionData.activeDays}</strong><span>Active days</span></div><div><strong>{contributionData.currentStreak}</strong><span>Current streak</span></div></div><div className="cc-contribution-wrap"><div className="cc-contribution-months"><span>Jan</span><span>Mar</span><span>May</span><span>Jul</span><span>Sep</span><span>Nov</span></div><div className="cc-contribution-grid" aria-label="Learning and coding contribution graph">{contributionData.cells.map((cell) => { const level = cell.count === 0 ? 0 : Math.min(4, Math.ceil((cell.count / Math.max(contributionData.max, 1)) * 4)); return <span key={cell.key} className={`cc-contribution-cell level-${level}`} title={`${cell.count} contribution${cell.count === 1 ? "" : "s"} on ${cell.date.toLocaleDateString()}`} />; })}</div><div className="cc-contribution-legend"><span>Less</span><i className="level-0" /><i className="level-1" /><i className="level-2" /><i className="level-3" /><i className="level-4" /><span>More</span></div></div></section>

          {/* ── Problem Solving & Language / Difficulty Analytics ── */}
          <section className="cc-profile-card cc-profile-coding-analytics">
            <div className="cc-profile-section-title">
              <div>
                <h2>Coding Practice &amp; Language Analysis</h2>
                <span>Problem solving performance across programming languages and challenge difficulty levels</span>
              </div>
              <div className="cc-coding-analytics-head-actions">
                <div className="cc-coding-lang-toggle">
                  <button
                    type="button"
                    className={langMetricMode === "accepted" ? "active" : ""}
                    onClick={() => setLangMetricMode("accepted")}
                  >
                    Accepted Solved
                  </button>
                  <button
                    type="button"
                    className={langMetricMode === "all" ? "active" : ""}
                    onClick={() => setLangMetricMode("all")}
                  >
                    All Submissions
                  </button>
                </div>
                <Link to="/coding" className="cc-profile-sub-link">
                  <FaCode /> Practice DSA
                </Link>
              </div>
            </div>

            {codingSubmissions.length === 0 ? (
              <div className="cc-profile-empty">
                <FaCode />
                <span>No coding submissions recorded yet. Solve DSA challenges in JavaScript, Python, C++, or Java to view your language and difficulty analytics.</span>
                <Link to="/coding">Start practicing</Link>
              </div>
            ) : (
              <div className="cc-coding-analytics-body">
                <div className="cc-coding-analytics-grid">
                  {/* Left Column: Languages Used Bar Graph */}
                  <div className="cc-coding-graph-card">
                    <div className="cc-coding-graph-header">
                      <div className="cc-coding-graph-title">
                        <FaCode style={{ color: "#38bdf8" }} />
                        <strong>Languages Used</strong>
                      </div>
                      <span className="cc-coding-graph-pill">
                        {codingLanguageStats.totalCount} {langMetricMode === "accepted" ? "Solved" : "Submissions"}
                      </span>
                    </div>

                    <div className="cc-coding-chart-container">
                      <Bar data={codingLanguageStats.chartData} options={langChartOptions} />
                    </div>

                    <div className="cc-coding-badges-wrap">
                      {codingLanguageStats.badges.map((b) => (
                        <div className="cc-coding-lang-badge" key={b.key}>
                          <span className="cc-lang-dot" style={{ backgroundColor: b.color }} />
                          <span className="cc-lang-name">{b.label}</span>
                          <strong className="cc-lang-val">{b.count}</strong>
                          <span className="cc-lang-pct">({b.percent}%)</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right Column: Difficulties Analysis Bar Graph */}
                  <div className="cc-coding-graph-card">
                    <div className="cc-coding-graph-header">
                      <div className="cc-coding-graph-title">
                        <FaChartLine style={{ color: "#10b981" }} />
                        <strong>Difficulty Analysis</strong>
                      </div>
                      <span className="cc-coding-graph-pill">
                        {codingDifficultyStats.totalSolved} Solved Unique
                      </span>
                    </div>

                    <div className="cc-coding-chart-container">
                      <Bar data={codingDifficultyStats.chartData} options={diffChartOptions} />
                    </div>

                    {/* Difficulty Mini-Cards */}
                    <div className="cc-difficulty-cards-wrap">
                      {codingDifficultyStats.cards.map((c) => (
                        <div
                          className="cc-diff-mini-card"
                          key={c.diff}
                          style={{ borderColor: c.config.color, background: c.config.lightBg }}
                        >
                          <div className="cc-diff-mini-header">
                            <span className="cc-diff-name" style={{ color: c.config.color }}>
                              {c.diff}
                            </span>
                            <span className="cc-diff-ratio">
                              <strong>{c.solved}</strong> / {c.total || "—"}
                            </span>
                          </div>
                          <div className="cc-diff-progress-track">
                            <i style={{ width: `${c.percent}%`, backgroundColor: c.config.color }} />
                          </div>
                          <div className="cc-diff-mini-footer">
                            <span>{c.percent}% completed</span>
                            <span>{c.attempted} tried</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="cc-profile-card cc-profile-learning"><div className="cc-profile-section-title"><div><h2>Enrolled courses &amp; active learning tracks</h2><span>{enrollments.length} tracks connected to your profile</span></div><Link to="/courses">View courses <FaArrowRight /></Link></div>{enrollments.length === 0 ? <div className="cc-profile-empty"><FaBookOpen /><span>No courses yet. Start a learning track to see progress here.</span><Link to="/courses">Browse courses</Link></div> : <div className="cc-profile-course-list">{enrollments.slice(0, 5).map((enrollment) => { const progress = courseProgress(enrollment); const expired = enrollment.expiresAt && new Date(enrollment.expiresAt) < new Date(); return <div className="cc-profile-course" key={enrollment._id}><div className="cc-profile-course-top"><div><Link to={`/courses/${enrollment.course?._id}`}>{enrollment.course?.title || "Course"}</Link><span>{enrollment.course?.subtitle || "Structured learning path"}</span></div><b className={expired ? "expired" : "active"}>{expired ? "Expired" : `${progress}% complete`}</b></div><div className="cc-profile-course-bar"><i className={expired ? "expired" : ""} style={{ width: `${progress}%` }} /></div><div className="cc-profile-course-bottom"><span>{expired ? "Renew access to continue" : "Keep building momentum"}</span><div style={{ display: "flex", alignItems: "center", gap: "8px" }}>{progress === 100 && <button type="button" onClick={() => openCertificate(enrollment)} disabled={loadingCert} style={{ display: "inline-flex", alignItems: "center", gap: "4px", border: "1px solid #16a34a", background: "rgba(22, 163, 74, 0.12)", color: "#16a34a", borderRadius: "4px", padding: "3px 8px", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}><FaAward /> Certificate</button>}<Link to={`/courses/${enrollment.course?._id}`}>Resume learning <FaArrowRight /></Link></div></div></div>; })}</div>}</section>

          {showAnalytics && <section className="cc-profile-card cc-profile-analytics"><div className="cc-profile-section-title"><div><h2>Assessment performance</h2><span>Recent exam scores and consistency</span></div><span className="cc-profile-kpi">{examMetrics.average}% avg.</span></div>{attempts.length ? <div className="cc-profile-chart"><Line data={examChartData} options={{ responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }} /></div> : <div className="cc-profile-empty"><FaChartLine /><span>Complete an exam to unlock performance analytics.</span></div>}</section>}

          <section className="cc-profile-card cc-profile-posts"><div className="cc-profile-section-title"><div><h2>Recent code snippets &amp; feed posts</h2><span>Your latest contributions to the learning community</span></div><Link to="/">Open feed <FaArrowRight /></Link></div>{posts.length === 0 ? <div className="cc-profile-empty"><FaCode /><span>No posts yet. Share your first idea with the community.</span><Link to="/">Open dashboard</Link></div> : <div className="cc-profile-post-list">{posts.slice(0, 8).map((post) => editingPostId === post._id ? <div className="cc-profile-edit-post" key={post._id}><textarea value={editText} onChange={(event) => setEditText(event.target.value)} /><div>{editCodeBlocks.map((block, index) => <div key={index}><input value={block.language} onChange={(event) => handleEditCodeChange(index, "language", event.target.value)} /><textarea value={block.code} onChange={(event) => handleEditCodeChange(index, "code", event.target.value)} /></div>)}</div><input type="file" multiple accept="image/*" onChange={(event) => setEditImages((event.target.files && Array.from(event.target.files)) || [])} /><div className="cc-profile-edit-actions"><button onClick={() => saveEdit(post._id)}><FaSave /> Save</button><button onClick={() => setEditingPostId(null)}><FaTimes /> Cancel</button></div></div> : <article className="cc-profile-post" key={post._id}><div className="cc-profile-post-head"><span><FaCode /> {post.codeBlocks?.length ? "Code snippet" : "Community post"}</span>                    <time dateTime={post.createdAt || undefined}>{formatDateTime(post.createdAt)}</time></div><p>{post.text || "Shared a coding update with the community."}</p>{post.images?.length > 0 && <div className="cc-profile-post-images">{post.images.slice(0, 3).map((image) => <img key={image} src={optimizedImageUrl(image, 700)} alt="Post attachment" />)}</div>}{post.codeBlocks?.slice(0, 1).map((block) => <pre key={block.code}><code>{block.code}</code></pre>)}<div className="cc-profile-post-actions"><button onClick={() => startEdit(post)}><FaEdit /> Edit</button><button onClick={() => deletePost(post._id)}><FaTrash /> Delete</button></div></article>)}</div>}</section>
        </main>
      </div>

      {editingProfile && <div className="cc-profile-modal-backdrop" onClick={() => setEditingProfile(false)}><div className="cc-profile-modal" onClick={(event) => event.stopPropagation()}><div className="cc-profile-modal-head"><h2>Edit profile</h2><button onClick={() => setEditingProfile(false)}><FaTimes /></button></div>{Object.entries({ name: "Full name", college: "College / organization", degree: "Degree / specialization", yearOfPassing: "Year of passing" }).map(([field, label]) => <label key={field}>{label}<input value={profileDraft[field]} onChange={(event) => setProfileDraft((current) => ({ ...current, [field]: event.target.value }))} /></label>)}<div className="cc-profile-modal-actions"><button onClick={() => setEditingProfile(false)}>Cancel</button><button onClick={saveProfile}><FaSave /> Save profile</button></div><div className="cc-profile-security"><h3>Security</h3><p>Change your account password. Leave the current password blank if you signed in with Google or GitHub and have not set one yet.</p><label>Current password<input type="password" autoComplete="current-password" value={passwordDraft.currentPassword} onChange={(event) => setPasswordDraft((current) => ({ ...current, currentPassword: event.target.value }))} /></label><label>New password<input type="password" autoComplete="new-password" minLength={8} value={passwordDraft.newPassword} onChange={(event) => setPasswordDraft((current) => ({ ...current, newPassword: event.target.value }))} /></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength={8} value={passwordDraft.confirmPassword} onChange={(event) => setPasswordDraft((current) => ({ ...current, confirmPassword: event.target.value }))} /></label><button className="cc-profile-password-button" onClick={changePassword} disabled={changingPassword || !passwordDraft.newPassword || !passwordDraft.confirmPassword}>{changingPassword ? "Updating..." : "Update password"}</button><p><Link to="/account/security">Manage two-factor authentication</Link></p></div></div></div>}

      {/* ── Official Course Completion Certificate Modal ── */}
      {activeCertificate && (
        <CourseCertificate certificate={activeCertificate} onClose={() => setActiveCertificate(null)} />
      )}
    </div>
  );
}
