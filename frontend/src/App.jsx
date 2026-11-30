
import React from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import Login from "./pages/login";
import Register from "./pages/register";
import TeamLeaderRegister from "./pages/TeamLeaderRegister";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import TeamAdminDashboard from "./pages/TeamAdminDashboard";

function Dashboard() {
  const user = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  if (!user || !localStorage.getItem("access_token")) {
    return <Navigate to="/login" replace />;
  }

  const logout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    window.location.href = "/login";
  };

  return (
    <div style={{ padding: "40px" }}>
      <h1>Welcome, {user.name}!</h1>

      <p>Employee ID: {user.employee_id}</p>

      <p>Role: {user.role}</p>

      <button onClick={logout}>
        Logout
      </button>
    </div>
  );
}

function TeamLeaderDashboard() {
  const user = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  if (!user || user.role !== "team_leader") {
    return <Navigate to="/login" replace />;
  }

  return (
    <div style={{ padding: "40px" }}>
      <h1>Welcome, {user.name}!</h1>
      <h3>Team Leader Dashboard</h3>
      <p>Team Leader ID: {user.employee_id}</p>
      <button onClick={() => {
        localStorage.removeItem("access_token");
        localStorage.removeItem("user");
        window.location.href = "/login";
      }}>
        Logout
      </button>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>

        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/dashboard"
          element={<EmployeeDashboard />}
        />

        <Route
          path="/team-leader-register"
          element={<TeamLeaderRegister />}
        />

        <Route
          path="/team-leader-dashboard"
          element={<TeamAdminDashboard />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
