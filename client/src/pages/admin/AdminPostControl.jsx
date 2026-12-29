import React, { useEffect, useState } from "react";
import PageHero from "../../components/PageHero";
import api from "../../api/api";
import { formatDateTime } from "../../utils/formatDateTime";
import { exportToExcel } from "../../utils/excelExport";
import ExportExcelButton from "../../components/ExportExcelButton";

export default function AdminPostControl() {
  const [posts, setPosts] = useState([]);
  const [editId, setEditId] = useState(null);
  const [editPost, setEditPost] = useState({ title: "", content: "" });
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      const res = await api.get("/posts/admin/all");
      setPosts(res.data || []);
    } catch (err) {
      console.error("Failed to load posts:", err);
    }
  };

  const handleExport = () => {
    setExporting(true);
    try {
      const data = posts.map((post, idx) => {
        const authorStr = typeof post.author === "object"
          ? post.author?.name || post.author?.username || post.author?.email || post.author?._id || "Unknown"
          : String(post.author || "Unknown");

        return {
          "S.No": idx + 1,
          "Title": post.title || "Untitled",
          "Content": post.content || "",
          "Author": authorStr,
          "Created Date": post.createdAt ? formatDateTime(post.createdAt) : "N/A",
          "Post ID": post._id,
        };
      });

      exportToExcel({
        filename: "Admin_Community_Posts",
        sheetName: "Posts",
        data,
      });
    } catch (err) {
      alert("Failed to export posts to Excel: " + err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (id) => {
    await api.delete(`/posts/admin/${id}`);
    fetchPosts();
  };

  const handleEdit = (post) => {
    setEditId(post._id);
    setEditPost({ title: post.title, content: post.content });
  };

  const handleUpdate = async (id) => {
    await api.put(`/posts/admin/${id}`, editPost);
    setEditId(null);
    setEditPost({ title: "", content: "" });
    fetchPosts();
  };

  return (
    <div className="cc-shell">
      <PageHero compact kind="community" title={"Moderate posts"} description={"Review, edit or remove anything shared in the community feed."} actions={<>

        <ExportExcelButton
          onClick={handleExport}
          loading={exporting}
          disabled={posts.length === 0}
          label="Export Posts to Excel"
        /></>} />
      <ul className="list-group">
        {posts.map((post) => (
          <li key={post._id} className="list-group-item">
            {editId === post._id ? (
              <div>
                <input
                  value={editPost.title}
                  onChange={(e) =>
                    setEditPost((p) => ({ ...p, title: e.target.value }))
                  }
                  className="form-control mb-2"
                  placeholder="Title"
                />
                <textarea
                  value={editPost.content}
                  onChange={(e) =>
                    setEditPost((p) => ({ ...p, content: e.target.value }))
                  }
                  className="form-control mb-2"
                  placeholder="Content"
                />
                <button
                  className="btn btn-success btn-sm me-2"
                  onClick={() => handleUpdate(post._id)}
                >
                  Save
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditId(null)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  {/* <strong>{post.title}</strong> by{" "}
                  {post.author?.username || post.author}
                  <div className="text-muted small">{post.content}</div> */}
                  <strong>{post.title}</strong> by{" "}
                  {typeof post.author === "object"
                    ? post.author.username ||
                      post.author.email ||
                      post.author._id
                    : post.author}
                  <div className="text-muted small">{post.content}</div>
                  <time
                    className="text-muted small d-block"
                    dateTime={post.createdAt || undefined}
                  >
                    {formatDateTime(post.createdAt)}
                  </time>
                </div>
                <div>
                  <button
                    className="btn btn-outline-secondary btn-sm me-2"
                    onClick={() => handleEdit(post)}
                  >
                    Edit
                  </button>
                  <button
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => handleDelete(post._id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
