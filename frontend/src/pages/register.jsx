
import React, { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import "../css/Auth.css";

// Connect to deployed Render backend
const API_URL = `${import.meta.env.VITE_API_URL}/auth`;

function Register() {
    const navigate = useNavigate();

    const [form, setForm] = useState({
        name: "",
        employee_id: "",
        password: "",
        confirmPassword: ""
    });

    const [message, setMessage] = useState("");
    const [error, setError] = useState(false);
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
        setError(false);

        if (
            !form.name.trim() ||
            !form.employee_id.trim() ||
            !form.password ||
            !form.confirmPassword
        ) {
            setError(true);
            setMessage("Please fill in all fields.");
            return;
        }

        if (form.password !== form.confirmPassword) {
            setError(true);
            setMessage("Passwords do not match");
            return;
        }

        if (form.password.length < 8) {
            setError(true);
            setMessage("Password must contain at least 8 characters");
            return;
        }

        try {
            setLoading(true);

            const response = await axios.post(
                `${API_URL}/register`,
                {
                    name: form.name.trim(),
                    employee_id: form.employee_id.trim().toUpperCase(),
                    password: form.password
                }
            );

            setMessage(
                response.data.message || "Registration successful!"
            );
            setError(false);

            setTimeout(() => {
                navigate("/login");
            }, 1200);

        } catch (err) {
            setError(true);

            setMessage(
                err.response?.data?.message ||
                err.response?.data?.error ||
                "Registration failed. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card">

                <div className="auth-header">
                    <div className="logo">EDP</div>

                    <h2>Create Account</h2>

                    <p>
                        Employee Daily Progress Tracking System
                    </p>
                </div>

                {message && (
                    <div className={`message ${error ? "error" : "success"}`}>
                        {message}
                    </div>
                )}

                <form onSubmit={handleSubmit}>

                    <label>Employee Name</label>

                    <input
                        type="text"
                        name="name"
                        placeholder="Enter employee name"
                        value={form.name}
                        onChange={handleChange}
                        autoComplete="name"
                        required
                    />

                    <label>Employee ID Number</label>

                    <input
                        type="text"
                        name="employee_id"
                        placeholder="Example: EMP001"
                        value={form.employee_id}
                        onChange={handleChange}
                        autoComplete="username"
                        required
                    />

                    <label>Password</label>

                    <input
                        type="password"
                        name="password"
                        placeholder="Enter password"
                        value={form.password}
                        onChange={handleChange}
                        minLength={8}
                        autoComplete="new-password"
                        required
                    />

                    <label>Confirm Password</label>

                    <input
                        type="password"
                        name="confirmPassword"
                        placeholder="Confirm password"
                        value={form.confirmPassword}
                        onChange={handleChange}
                        autoComplete="new-password"
                        required
                    />

                    <button type="submit" disabled={loading}>
                        {loading ? "Creating Account..." : "Register"}
                    </button>

                </form>

                <div className="auth-footer">
                    Already have an account?
                    <Link to="/login"> Login</Link>
                </div>

                <p className="auth-footer">
                    Are you a Team Leader?
                    <Link to="/team-leader-register">
                        Register as Team Leader
                    </Link>
                </p>

            </div>
        </div>
    );
}

export default Register;
