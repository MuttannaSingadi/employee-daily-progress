
import React, { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";

const API_URL = "http://127.0.0.1:5000/api/auth";

function Login() {
    const navigate = useNavigate();

    const [employeeId, setEmployeeId] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();

        setMessage("");

        if (!employeeId.trim() || !password.trim()) {
            setMessage("Please enter Employee ID and Password.");
            return;
        }

        try {
            setLoading(true);

            const response = await axios.post(
                `${API_URL}/login`,
                {
                    employee_id: employeeId.trim().toUpperCase(),
                    password: password
                }
            );

            const { access_token, user } = response.data;

            if (!access_token || !user) {
                setMessage("Invalid server response. Please try again.");
                return;
            }

            // Store authentication token
            localStorage.setItem("access_token", access_token);

            // Store logged-in user details
            localStorage.setItem("user", JSON.stringify(user));

            // Navigate based on user role
            if (user.role === "team_leader") {
                navigate("/team-leader-dashboard", { replace: true });
            } else if (user.role === "employee") {
                navigate("/dashboard", { replace: true });
            } else if (user.role === "admin") {
                navigate("/admin-dashboard", { replace: true });
            } else if (user.role === "manager") {
                navigate("/manager-dashboard", { replace: true });
            } else {
                setMessage("Your account role is not recognized.");
                localStorage.removeItem("access_token");
                localStorage.removeItem("user");
            }

        } catch (err) {
            setMessage(
                err.response?.data?.message ||
                err.response?.data?.error ||
                "Invalid Employee ID or Password"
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

                    <h2>Welcome Back!</h2>

                    <p>
                        Employee Daily Progress Tracking System
                    </p>
                </div>

                {message && (
                    <div className="message error">
                        {message}
                    </div>
                )}

                <form onSubmit={handleSubmit}>

                    <label>Employee ID Number</label>

                    <input
                        type="text"
                        placeholder="Enter Employee ID"
                        value={employeeId}
                        onChange={(e) => setEmployeeId(e.target.value)}
                        autoComplete="username"
                        required
                    />

                    <label>Password</label>

                    <input
                        type="password"
                        placeholder="Enter password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        required
                    />

                    <button type="submit" disabled={loading}>
                        {loading ? "Logging in..." : "Login"}
                    </button>

                </form>

                <div className="auth-footer">
                    New employee?
                    <Link to="/register"> Create Account</Link>
                </div>

            </div>
        </div>
    );
}

export default Login;
