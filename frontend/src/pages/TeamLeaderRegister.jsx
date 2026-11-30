
import React, { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";

// Use Render API in production and localhost during local development
const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api";

function TeamLeaderRegister() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    employee_id: "",
    password: "",
    confirmPassword: "",
    registration_code: ""
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (form.password !== form.confirmPassword) {
      setMessage("Passwords do not match");
      return;
    }

    if (form.password.length < 8) {
      setMessage("Password must contain at least 8 characters");
      return;
    }

    try {
      setLoading(true);

      const response = await axios.post(
        `${API}/auth/register-team-leader`,
        {
          name: form.name,
          employee_id: form.employee_id,
          password: form.password,
          registration_code: form.registration_code
        }
      );

      setMessage(response.data.message);

      setTimeout(() => navigate("/login"), 1200);

    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        "Team Leader registration failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">

        <div className="auth-header">
          <div className="logo">TL</div>
          <h2>Team Leader Registration</h2>
          <p>Create your Team Leader account</p>
        </div>

        {message && (
          <div className="message error">{message}</div>
        )}

        <form onSubmit={handleSubmit}>

          <label>Team Leader Name</label>
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Enter full name"
            required
          />

          <label>Team Leader ID</label>
          <input
            name="employee_id"
            value={form.employee_id}
            onChange={handleChange}
            placeholder="Example: TL001"
            required
          />

          <label>Password</label>
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="Minimum 8 characters"
            required
          />

          <label>Confirm Password</label>
          <input
            type="password"
            name="confirmPassword"
            value={form.confirmPassword}
            onChange={handleChange}
            placeholder="Confirm password"
            required
          />

          <label>Admin Registration Code</label>
          <input
            type="password"
            name="registration_code"
            value={form.registration_code}
            onChange={handleChange}
            placeholder="Enter registration code"
            required
          />

          <button type="submit" disabled={loading}>
            {loading ? "Registering..." : "Register as Team Leader"}
          </button>

        </form>

        <p className="auth-footer">
          Already registered? <Link to="/login">Login</Link>
        </p>

      </div>
    </div>
  );
}

export default TeamLeaderRegister;
