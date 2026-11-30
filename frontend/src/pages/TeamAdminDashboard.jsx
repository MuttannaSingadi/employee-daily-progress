
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../css/TeamAdminDashboard.css";
import {
    PieChart,
    Pie,
    Cell,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer
} from "recharts";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api";

function TeamAdminDashboard() {
    const navigate = useNavigate();

    const user = JSON.parse(
        localStorage.getItem("user") || "null"
    );

    const token = localStorage.getItem("access_token");

    const [activeTab, setActiveTab] = useState("Home");
    const [reports, setReports] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [search, setSearch] = useState("");
    const [selectedDate, setSelectedDate] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedReport, setSelectedReport] = useState(null);
    const [recipientName, setRecipientName] = useState("");
    const [sendMessage, setSendMessage] = useState("");
    const [sending, setSending] = useState(false);

    // --------------------------------
    // AUTHORIZATION
    // --------------------------------

    useEffect(() => {
        if (!token || !user) {
            navigate("/login");
            return;
        }

        if (user.role !== "team_leader") {
            navigate("/login");
            return;
        }

        fetchDashboardData();
    }, []);

    // --------------------------------
    // FETCH TEAM DASHBOARD DATA
    // --------------------------------

    const fetchDashboardData = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await axios.get(
                `${API}/team-leader/dashboard`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setReports(response.data.reports || []);
            setEmployees(response.data.employees || []);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load Team Admin Dashboard data. Check your backend API."
            );
        } finally {
            setLoading(false);
        }
    };

    // --------------------------------
    // OPEN SEND POPUP AND SEND FILE
    // --------------------------------

    const openSendPopup = (report) => {
        setSelectedReport(report);
        setRecipientName("");
        setSendMessage("");
    };

    const closeSendPopup = () => {
        setSelectedReport(null);
        setRecipientName("");
        setSendMessage("");
    };

    const handleSendFile = async () => {
        const enteredName = recipientName.trim();

        if (!enteredName) {
            setSendMessage("Please enter the employee name.");
            return;
        }

        // Match the entered name with a registered employee.
        const matchingEmployees = employees.filter(
            employee =>
                employee.name.trim().toLowerCase() === enteredName.toLowerCase()
        );

        if (matchingEmployees.length === 0) {
            setSendMessage("Employee name not found. Enter a registered employee name.");
            return;
        }

        if (matchingEmployees.length > 1) {
            setSendMessage("More than one employee has this name. Please use a unique employee name.");
            return;
        }

        if (!selectedReport?.file_path) {
            setSendMessage("This report does not have a file path.");
            return;
        }

        try {
            setSending(true);
            setSendMessage("");

            const response = await axios.post(
                `${API}/team-leader/send-file`,
                {
                    progress_id: selectedReport.id,
                    recipient_id: matchingEmployees[0].id
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setSendMessage(response.data.message || "File sent successfully.");
            setTimeout(() => {
                closeSendPopup();
            }, 1000);
        } catch (err) {
            setSendMessage(
                err.response?.data?.message || "Unable to send file. Check the backend API."
            );
        } finally {
            setSending(false);
        }
    };

    // --------------------------------
    // FILTER REPORTS BY NAVBAR
    // --------------------------------

    const filteredReports = useMemo(() => {
        let result = [...reports];

        if (activeTab === "Production") {
            result = result.filter(
                item => item.progress_type === "Production"
            );
        } else if (activeTab === "QC EMP") {
            result = result.filter(
                item => item.progress_type === "QC"
            );
        } else if (activeTab === "QA EMP") {
            result = result.filter(
                item => item.progress_type === "QA"
            );
        }

        if (selectedDate) {
            result = result.filter(
                item => item.report_date === selectedDate
            );
        }

        if (search.trim()) {
            const searchText = search.toLowerCase();

            result = result.filter(item =>
                [
                    item.employee_name,
                    item.employee_id,
                    item.project_name,
                    item.part_no,
                    item.file_path
                ].some(value =>
                    String(value || "")
                        .toLowerCase()
                        .includes(searchText)
                )
            );
        }

        return result;
    }, [reports, activeTab, selectedDate, search]);

    // --------------------------------
    // DASHBOARD STATISTICS
    // --------------------------------

    const stats = useMemo(() => {
        const uniqueEmployees = new Set(
            reports.map(item => item.employee_id).filter(Boolean)
        );

        const production = reports.filter(
            item => item.progress_type === "Production"
        );

        const qc = reports.filter(
            item => item.progress_type === "QC"
        );

        const qa = reports.filter(
            item => item.progress_type === "QA"
        );

        const completed = reports.filter(
            item => item.progress === "COM"
        );

        const inProgress = reports.filter(
            item => item.progress === "IP"
        );

        const totalKM = reports.reduce(
            (sum, item) => sum + Number(item.completed_km || 0),
            0
        );

        const totalHours = reports.reduce(
            (sum, item) => sum + Number(item.hours || 0),
            0
        );

        const totalPolygons = reports.reduce(
            (sum, item) => sum + Number(item.polygon_count || 0),
            0
        );

        return {
            totalEmployees: employees.length || uniqueEmployees.size,
            totalReports: reports.length,
            production: production.length,
            qc: qc.length,
            qa: qa.length,
            completed: completed.length,
            inProgress: inProgress.length,
            totalKM,
            totalHours,
            totalPolygons
        };
    }, [reports, employees]);

    // --------------------------------
    // LOGOUT
    // --------------------------------

    const handleLogout = () => {
        localStorage.removeItem("access_token");
        localStorage.removeItem("user");
        navigate("/login");
    };

    // --------------------------------
    // NAVIGATION MENU
    // --------------------------------

    const menuItems = [
        { name: "Home", icon: "⌂" },
        { name: "Production", icon: "▣" },
        { name: "QC EMP", icon: "✓" },
        { name: "QA EMP", icon: "◈" },
        { name: "Analysis", icon: "▥" }
    ];

    // --------------------------------
    // REPORT TABLE
    // --------------------------------

    const renderReportTable = () => (
        <div className="team-table-wrapper">
            <table className="team-report-table">
                <thead>
                    <tr>
                        <th>Employee Name</th>
                        <th>Employee ID</th>
                        <th>Project Name</th>
                        <th>Part No</th>
                        <th>Completed KM</th>
                        <th>Hours</th>
                        <th>Polygon Count / Point</th>
                        <th>File Path</th>
                        <th>Date</th>
                        <th>Progress Type</th>
                        <th>Status</th>
                        <th>Send</th>
                    </tr>
                </thead>

                <tbody>
                    {filteredReports.length > 0 ? (
                        filteredReports.map(item => (
                            <tr key={item.id}>
                                <td>{item.employee_name}</td>
                                <td>{item.employee_id}</td>
                                <td>{item.project_name}</td>
                                <td>{item.part_no}</td>
                                <td>{item.completed_km}</td>
                                <td>{item.hours}</td>
                                <td>{item.polygon_count}</td>
                                <td className="team-file-path">
                                    {item.file_path || "-"}
                                </td>
                                <td>{item.report_date}</td>
                                <td>
                                    <span className={`type-${String(item.progress_type || "").toLowerCase()}`}>
                                        {item.progress_type || "-"}
                                    </span>
                                </td>
                                <td>
                                    <span
                                        className={
                                            item.progress === "COM"
                                                ? "team-status-com"
                                                : "team-status-ip"
                                        }
                                    >
                                        {item.progress}
                                    </span>
                                </td>
                                <td>
                                    <button
                                        type="button"
                                        className="team-send-btn"
                                        onClick={() => openSendPopup(item)}
                                        disabled={!item.file_path}
                                    >
                                        Send
                                    </button>
                                </td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td colSpan="12" className="team-empty">
                                No employee progress records found.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );

    // --------------------------------
    // HOME DASHBOARD
    // --------------------------------

    const renderHome = () => (
        <>
            <div className="team-welcome">
                <div>
                    <h2>Welcome, {user?.name}</h2>
                    <p>Monitor and manage employee daily progress.</p>
                </div>

                <button
                    className="team-refresh-btn"
                    onClick={fetchDashboardData}
                    disabled={loading}
                >
                    ↻ Refresh Data
                </button>
            </div>

            <div className="team-stats-grid">
                <div className="team-stat-card">
                    <span>Total Employees</span>
                    <h2>{stats.totalEmployees}</h2>
                </div>

                <div className="team-stat-card">
                    <span>Total Reports</span>
                    <h2>{stats.totalReports}</h2>
                </div>

                <div className="team-stat-card">
                    <span>Production Reports</span>
                    <h2>{stats.production}</h2>
                </div>

                <div className="team-stat-card">
                    <span>QC Reports</span>
                    <h2>{stats.qc}</h2>
                </div>

                <div className="team-stat-card">
                    <span>QA Reports</span>
                    <h2>{stats.qa}</h2>
                </div>

                <div className="team-stat-card">
                    <span>Completed Reports</span>
                    <h2>{stats.completed}</h2>
                </div>

                <div className="team-stat-card">
                    <span>In Progress</span>
                    <h2>{stats.inProgress}</h2>
                </div>

                <div className="team-stat-card">
                    <span>Total Completed KM</span>
                    <h2>{stats.totalKM.toFixed(2)}</h2>
                </div>

                <div className="team-stat-card">
                    <span>Total Working Hours</span>
                    <h2>{stats.totalHours.toFixed(2)}</h2>
                </div>

                <div className="team-stat-card">
                    <span>Total Polygon Count</span>
                    <h2>{stats.totalPolygons}</h2>
                </div>
            </div>

            <section className="team-content-card">
                <h3>Recent Employee Progress</h3>
                {renderReportTable()}
            </section>
        </>
    );

    // --------------------------------
    // ANALYSIS DASHBOARD
    // --------------------------------

    const renderAnalysis = () => {
    const typeData = [
        { name: "Production", value: stats.production },
        { name: "QC", value: stats.qc },
        { name: "QA", value: stats.qa }
    ];

    const statusData = [
        { name: "Completed", value: stats.completed },
        { name: "In Progress", value: stats.inProgress }
    ];

    // Replace employeeReports with your actual employee-wise report data.
    const employeeData = Object.values(
        (reports || []).reduce((acc, report) => {
            const name = report.employee_name || report.name || "Unknown";

            if (!acc[name]) {
                acc[name] = { employee: name, completedKM: 0 };
            }

            acc[name].completedKM += Number(report.completed_km || 0);
            return acc;
        }, {})
    );

    return (
        <>
            <div className="team-page-heading">
                <h2>Progress Analysis</h2>
                <p>Overall employee performance summary.</p>
            </div>

            {/* KPI Cards */}
            <div className="team-stats-grid">
                <div className="team-stat-card">
                    <span>Total Completed KM</span>
                    <h2>{stats.totalKM.toFixed(2)}</h2>
                </div>

                <div className="team-stat-card">
                    <span>Total Working Hours</span>
                    <h2>{stats.totalHours.toFixed(2)}</h2>
                </div>

                <div className="team-stat-card">
                    <span>Total Polygon Count</span>
                    <h2>{stats.totalPolygons}</h2>
                </div>

                <div className="team-stat-card">
                    <span>Total Reports</span>
                    <h2>{stats.totalReports}</h2>
                </div>
            </div>

            {/* Charts */}
            <div className="team-analysis-charts">

                <section className="team-content-card">
                    <h3>Progress Type Distribution</h3>

                    <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                            <Pie
                                data={typeData}
                                dataKey="value"
                                nameKey="name"
                                cx="50%"
                                cy="50%"
                                outerRadius={95}
                                label
                            >
                                <Cell fill="#2563eb" />
                                <Cell fill="#10b981" />
                                <Cell fill="#f59e0b" />
                            </Pie>
                            <Tooltip />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                </section>

                <section className="team-content-card">
                    <h3>Report Status Overview</h3>

                    <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={statusData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" />
                            <YAxis allowDecimals={false} />
                            <Tooltip />
                            <Bar dataKey="value" fill="#2563eb" radius={[6, 6, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </section>

            </div>

            {/* Employee Performance */}
            <section className="team-content-card">
                <h3>Employee-wise Completed KM</h3>

                <ResponsiveContainer width="100%" height={320}>
                    <BarChart data={employeeData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="employee" />
                        <YAxis />
                        <Tooltip />
                        <Bar
                            dataKey="completedKM"
                            fill="#10b981"
                            radius={[6, 6, 0, 0]}
                        />
                    </BarChart>
                </ResponsiveContainer>
            </section>

            {/* Progress Summary */}
            <section className="team-content-card">
                <h3>Progress Type Summary</h3>

                <div className="team-analysis-list">
                    <div>
                        <span>Production</span>
                        <strong>{stats.production} reports</strong>
                    </div>
                    <div>
                        <span>QC</span>
                        <strong>{stats.qc} reports</strong>
                    </div>
                    <div>
                        <span>QA</span>
                        <strong>{stats.qa} reports</strong>
                    </div>
                    <div>
                        <span>Completed</span>
                        <strong>{stats.completed} reports</strong>
                    </div>
                    <div>
                        <span>In Progress</span>
                        <strong>{stats.inProgress} reports</strong>
                    </div>
                </div>
            </section>

            {/* Existing Employee Table */}
            <section className="team-content-card">
                <h3>Employee Progress Details</h3>
                {renderReportTable()}
            </section>
        </>
    );
};
    // --------------------------------
    // PAGE CONTENT
    // --------------------------------

    const renderContent = () => {
        if (activeTab === "Home") {
            return renderHome();
        }

        if (activeTab === "Analysis") {
            return renderAnalysis();
        }

        return (
            <>
                <div className="team-page-heading">
                    <h2>{activeTab}</h2>
                    <p>
                        Employee daily progress records
                    </p>
                </div>

                <section className="team-content-card">
                    {renderReportTable()}
                </section>
            </>
        );
    };

    return (
        <div className="team-admin-dashboard">

            {/* SIDEBAR / NAVBAR */}

            <aside className="team-sidebar">

                <div className="team-brand">
                    <h2>EDP</h2>
                    <p>Team Admin Panel</p>
                </div>

                <nav className="team-navigation">
                    {menuItems.map(item => (
                        <button
                            key={item.name}
                            className={
                                activeTab === item.name
                                    ? "team-nav-link active"
                                    : "team-nav-link"
                            }
                            onClick={() => {
                                setActiveTab(item.name);
                                setSearch("");
                                setSelectedDate("");
                            }}
                        >
                            <span>{item.icon}</span>
                            {item.name}
                        </button>
                    ))}
                </nav>

                <div className="team-sidebar-footer">
                    <p>{user?.name}</p>
                    <small>Team Leader</small>

                    <button
                        className="team-logout-btn"
                        onClick={handleLogout}
                    >
                        Logout
                    </button>
                </div>

            </aside>

            {/* MAIN CONTENT */}

            <main className="team-main-content">

                <header className="team-top-header">
                    <div>
                        <h2>Employee Progress Management</h2>
                        <p>Team Leader Dashboard</p>
                    </div>

                    <div className="team-user-info">
                        <strong>{user?.employee_id}</strong>
                    </div>
                </header>

                {/* SEARCH AND DATE FILTER */}

                <div className="team-filter-bar">

                    <input
                        type="text"
                        placeholder="Search employee, ID, project or part..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />

                    <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                    />

                    <button
                        onClick={() => {
                            setSearch("");
                            setSelectedDate("");
                        }}
                    >
                        Clear Filters
                    </button>

                </div>

                {loading ? (
                    <div className="team-loading">
                        Loading employee records...
                    </div>
                ) : error ? (
                    <div className="team-error">
                        <p>{error}</p>
                        <button onClick={fetchDashboardData}>
                            Try Again
                        </button>
                    </div>
                ) : (
                    renderContent()
                )}

                {selectedReport && (
                    <div className="team-send-modal-backdrop">
                        <div className="team-send-modal">
                            <h3>Send File to Employee</h3>

                            <p><strong>Project:</strong> {selectedReport.project_name}</p>
                            <p><strong>Part No:</strong> {selectedReport.part_no}</p>
                            <p className="team-send-filepath">
                                <strong>File:</strong> {selectedReport.file_path}
                            </p>

                            <label htmlFor="recipient-employee-name">
                                Employee Name
                            </label>
                            <input
                                id="recipient-employee-name"
                                type="text"
                                value={recipientName}
                                onChange={(e) => setRecipientName(e.target.value)}
                                placeholder="Enter registered employee name"
                                list="registered-employee-names"
                                autoComplete="off"
                            />
                            <datalist id="registered-employee-names">
                                {employees.map(employee => (
                                    <option
                                        key={employee.id}
                                        value={employee.name}
                                    />
                                ))}
                            </datalist>

                            {sendMessage && (
                                <p className="team-send-message">{sendMessage}</p>
                            )}

                            <div className="team-send-modal-actions">
                                <button
                                    type="button"
                                    onClick={handleSendFile}
                                    disabled={sending || !recipientName.trim()}
                                >
                                    {sending ? "Sending..." : "Send File"}
                                </button>
                                <button
                                    type="button"
                                    onClick={closeSendPopup}
                                    disabled={sending}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            </main>

        </div>
    );
}

export default TeamAdminDashboard;
