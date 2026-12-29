import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/api";
import { exportToExcel } from "../../utils/excelExport";
import ExportExcelButton from "../../components/ExportExcelButton";
import PageHero from "../../components/PageHero";
import { Button } from "../../components/ui/button";
import { BookOpen, ChartColumn, ChartSpline, ClipboardCheck, Code2, GraduationCap, MessageSquareText, ShieldCheck } from "lucide-react";

const TOOLS = [
  { to: "/admin/exams", label: "Exams", detail: "Edit papers, timings and answers", icon: ClipboardCheck, tone: "--cc-mod-exam" },
  { to: "/admin/analytics", label: "Exam analytics", detail: "Pass rates by college and batch", icon: ChartColumn, tone: "--cc-mod-exam" },
  { to: "/admin/courses", label: "Courses", detail: "Modules, lessons and pricing", icon: BookOpen, tone: "--cc-mod-course" },
  { to: "/admin/coding-problems", label: "Coding problems", detail: "Statements, tests and starters", icon: Code2, tone: "--cc-mod-code" },
  { to: "/admin/coding-analytics", label: "Coding analytics", detail: "Submissions and leaderboards", icon: ChartSpline, tone: "--cc-mod-code" },
  { to: "/admin/post-control", label: "Posts", detail: "Moderate the community feed", icon: MessageSquareText, tone: "--cc-mod-mentor" },
  { to: "/admin/students", label: "Students", detail: "Accounts, courses and attempts", icon: GraduationCap, tone: "--cc-primary" },
  { to: "/admin/admins", label: "Administrators", detail: "Who can manage the campus", icon: ShieldCheck, tone: "--cc-primary" },
];

export default function AdminDashboard() {
  const [exams, setExams] = useState([]);
  const [courses, setCourses] = useState([]);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    api.get("/exams").then((res) => setExams(res.data || [])).catch(() => {});
    api.get("/courses").then((res) => setCourses(res.data || [])).catch(() => {});
  }, []);

  const handleExportAll = () => {
    setExporting(true);
    try {
      const examsData = exams.map((e, idx) => ({
        "S.No": idx + 1,
        "Exam Title": e.title || "N/A",
        "Description": e.description || "N/A",
        "Duration (Minutes)": e.duration || 0,
        "Questions Count": Array.isArray(e.questions) ? e.questions.length : 0,
        "Status": e.isPublished ? "Published" : "Draft",
        "Created At": e.createdAt ? new Date(e.createdAt).toLocaleString() : "N/A",
        "Exam ID": e._id,
      }));

      const coursesData = courses.map((c, idx) => ({
        "S.No": idx + 1,
        "Course Title": c.title || "N/A",
        "Description": c.description || "N/A",
        "Topics Count": Array.isArray(c.topics) ? c.topics.length : 0,
        "Status": c.isPublished ? "Published" : "Draft",
        "Created At": c.createdAt ? new Date(c.createdAt).toLocaleString() : "N/A",
        "Course ID": c._id,
      }));

      exportToExcel({
        filename: "Admin_Dashboard_Overview",
        sheets: [
          { sheetName: "Exams", data: examsData },
          { sheetName: "Courses", data: coursesData },
        ],
      });
    } catch (err) {
      alert("Failed to export data to Excel: " + err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleExportExams = () => {
    const data = exams.map((e, idx) => ({
      "S.No": idx + 1,
      "Exam Title": e.title || "N/A",
      "Description": e.description || "N/A",
      "Duration (Minutes)": e.duration || 0,
      "Questions Count": Array.isArray(e.questions) ? e.questions.length : 0,
      "Status": e.isPublished ? "Published" : "Draft",
      "Created At": e.createdAt ? new Date(e.createdAt).toLocaleString() : "N/A",
      "Exam ID": e._id,
    }));
    exportToExcel({
      filename: "Admin_Exams_List",
      sheetName: "Exams",
      data,
    });
  };

  const handleExportCourses = () => {
    const data = courses.map((c, idx) => ({
      "S.No": idx + 1,
      "Course Title": c.title || "N/A",
      "Description": c.description || "N/A",
      "Topics Count": Array.isArray(c.topics) ? c.topics.length : 0,
      "Status": c.isPublished ? "Published" : "Draft",
      "Created At": c.createdAt ? new Date(c.createdAt).toLocaleString() : "N/A",
      "Course ID": c._id,
    }));
    exportToExcel({
      filename: "Admin_Courses_List",
      sheetName: "Courses",
      data,
    });
  };

  const lists = [
    { title: "Exams", items: exams, empty: "No exams yet. Create one to get started.", onExport: handleExportExams, to: (e) => `/admin/exams/${e._id}`, detail: (e) => `${e.questions?.length || 0} questions, ${e.duration || 0} min` },
    { title: "Courses", items: courses, empty: "No courses yet. Add one to get started.", onExport: handleExportCourses, to: (c) => `/admin/courses/${c._id}/edit`, detail: (c) => `${c.topics?.length || 0} modules` },
  ];

  return (
    <div className="cc-shell">
      <PageHero
        kind="admin"
        title="Run the campus"
        description={`${exams.length} exams and ${courses.length} courses are set up.`}
        actions={
          <>
            <Button asChild><Link to="/admin/create">Create exam</Link></Button>
            <Button asChild variant="outline"><Link to="/admin/courses/create">Add course</Link></Button>
            <ExportExcelButton onClick={handleExportAll} loading={exporting} label="Export all" title="Export exams and courses to an Excel file" />
          </>
        }
      />

      <div className="cc-action-grid cc-stagger tw:mb-6">
        {TOOLS.map(({ to, label, detail, icon: Icon, tone }) => (
          <Link key={to} to={to} className="cc-action-tile" style={{ "--tone": `var(${tone})` }}>
            <span>{React.createElement(Icon, { size: 20, "aria-hidden": true })}</span>
            <strong>{label}</strong>
            <small>{detail}</small>
          </Link>
        ))}
      </div>

      <div className="tw:grid tw:gap-5 tw:lg:grid-cols-2">
        {lists.map(({ title, items, empty, onExport, to, detail }) => (
          <section key={title} className="cc-panel tw:self-start">
            <div className="cc-panel-head">
              <h2>{title}</h2>
              <ExportExcelButton size="sm" onClick={onExport} disabled={items.length === 0} label="Export" />
            </div>
            {items.length === 0 && <p className="cc-empty">{empty}</p>}
            {items.map((item) => (
              <div key={item._id} className="cc-row">
                <div className="cc-row-title">{item.title}<small>{detail(item)}</small></div>
                <Button asChild variant="outline" size="sm"><Link to={to(item)}>Edit</Link></Button>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
