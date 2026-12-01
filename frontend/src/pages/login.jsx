
import React, { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import "../css/Auth.css";

const API_URL =
    `${import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api"}/auth`;

function Login() {
    const navigate = useNavigate();

    const [employeeId, setEmployeeId] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState("employee");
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

            // Check whether selected login type matches account role
            const expectedRole =
                role === "admin" ? "team_leader" : "employee";

            if (user.role !== expectedRole) {
                setMessage(
                    `This account is not registered for ${role === "admin" ? "Admin" : "Employee"} Login. Please select the correct login option.`
                );
                return;
            }

            localStorage.setItem("access_token", access_token);
            localStorage.setItem("user", JSON.stringify(user));

            // Navigate according to account role
            if (user.role === "team_leader") {
                navigate("/team-leader-dashboard", { replace: true });
            } else if (user.role === "employee") {
                navigate("/dashboard", { replace: true });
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

                    <label>Login As</label>

                    <div className="login-role-options">
                        <label>
                            <input
                                type="radio"
                                name="role"
                                value="employee"
                                checked={role === "employee"}
                                onChange={(e) => {
                                    setRole(e.target.value);
                                    setMessage("");
                                }}
                            />
                            Employee
                        </label>

                        <label>
                            <input
                                type="radio"
                                name="role"
                                value="admin"
                                checked={role === "admin"}
                                onChange={(e) => {
                                    setRole(e.target.value);
                                    setMessage("");
                                }}
                            />
                            Admin
                        </label>
                    </div>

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
                        {loading
                            ? "Logging in..."
                            : role === "admin"
                                ? "Admin Login"
                                : "Employee Login"}
                    </button>

                </form>

                <div className="auth-footer">
                    New employee?
                    <Link to="/register"> Create Account</Link>
                </div>

                <div className="auth-footer">
                    Team Leader?
                    <Link to="/team-leader-register">
                        {" "}Create Admin Account
                    </Link>
                </div>

            </div>
        </div>
    );
}

export default Login;
