import React, { useState } from "react";
import PageHero from "../../components/PageHero";
import api from "../../api/api";
import { useNavigate } from "react-router-dom";

export default function AddCourse() {
  const [form, setForm] = useState({
    title: "",
    description: "",
    price: 0,
  });
  const [imageFile, setImageFile] = useState(null);
  const nav = useNavigate();

  const handleImageChange = (e) => {
    setImageFile(e.target.files[0]);
  };

  const submit = async (e) => {
    e.preventDefault();
    const data = new FormData();
    data.append("title", form.title);
    data.append("description", form.description);
    data.append("price", String(Math.max(0, Number(form.price) || 0)));
    if (imageFile) data.append("image", imageFile);
    try {
      await api.post("/courses", data);
      nav("/admin/courses");
    } catch (err) {
      alert("Failed to add course");
    }
  };

  return (
    <div className="cc-shell">
      <PageHero compact kind="course" title={"Add a course"} description={"Start with the basics. You can add modules and lessons next."} />
      <form onSubmit={submit}>
        <div className="mb-3">
          <input
            className="form-control"
            placeholder="Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
        </div>
        <div className="mb-3">
          <textarea
            className="form-control"
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            required
          />
        </div>
        <div className="mb-3">
          <label className="form-label">Course Price (INR, 0 = Free):</label>
          <input
            type="number"
            min="0"
            step="0.01"
            className="form-control"
            placeholder="0"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
          />
        </div>
        <div className="mb-3">
          <label className="form-label">Upload Course Image (optional):</label>
          <input
            type="file"
            className="form-control"
            accept="image/*"
            onChange={handleImageChange}
          />
          {imageFile && (
            <div className="mt-2">
              <img
                src={URL.createObjectURL(imageFile)}
                alt="preview"
                style={{
                  width: 120,
                  height: 120,
                  objectFit: "cover",
                  borderRadius: 4,
                }}
              />
            </div>
          )}
        </div>
        <button className="btn btn-success">Add Course</button>
      </form>
    </div>
  );
}
