
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import AIInsights from "./AIInsights.jsx";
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
    const [selectedProject, setSelectedProject] = useState("");
    const [selectedProjectType, setSelectedProjectType] = useState("Production");
    const [selectedDocumentProject, setSelectedDocumentProject] = useState("");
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

    const openSendPopup = (report, defaultRecipientName = "") => {
        setSelectedReport(report);
        setRecipientName(defaultRecipientName);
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
        { name: "Project Wise", icon: "▤" },
        { name: "Production", icon: "▣" },
        { name: "QC EMP", icon: "✓" },
        { name: "QA EMP", icon: "◈" },
        { name: "Employee Projects", icon: "👥" },
        { name: "Documents", icon: "▧" },
        { name: "AI Insights", icon: "🤖" },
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
    // PROJECT-WISE EMPLOYEE PROGRESS
    // --------------------------------

    const projectNames = useMemo(() => {
        return [...new Set(
            reports
                .map(item => String(item.project_name || "").trim())
                .filter(Boolean)
        )].sort((a, b) => a.localeCompare(b));
    }, [reports]);


    // --------------------------------
    // EMPLOYEE-WISE PROJECT SUMMARY
    // --------------------------------

    const employeeProjectSummary = useMemo(() => {
        const employeeMap = {};

        reports.forEach(item => {
            const employeeName = item.employee_name || "Unknown";
            const employeeId = item.employee_id || "N/A";
            const employeeKey = employeeId !== "N/A"
                ? String(employeeId)
                : String(employeeName).trim().toLowerCase();

            if (!employeeMap[employeeKey]) {
                employeeMap[employeeKey] = {
                    employee_name: employeeName,
                    employee_id: employeeId,
                    projects: new Set()
                };
            }

            const projectName = String(item.project_name || "").trim();
            if (projectName) {
                employeeMap[employeeKey].projects.add(projectName);
            }
        });

        return Object.values(employeeMap)
            .map(employee => ({
                employee_name: employee.employee_name,
                employee_id: employee.employee_id,
                total_projects: employee.projects.size,
                project_names: [...employee.projects].sort((a, b) => a.localeCompare(b))
            }))
            .sort((a, b) => String(a.employee_name).localeCompare(String(b.employee_name)));
    }, [reports]);

    const projectWiseReports = useMemo(() => {
        if (!selectedProject) return [];

        return reports.filter(item => {
            const sameProject =
                String(item.project_name || "").trim() === selectedProject;
            const sameType = item.progress_type === selectedProjectType;
            const sameDate = !selectedDate || item.report_date === selectedDate;
            const searchText = search.trim().toLowerCase();
            const matchesSearch = !searchText || [
                item.part_no,
                item.employee_name,
                item.employee_id,
                item.project_name,
                item.progress_type,
                item.file_path
            ].some(value => String(value || "").toLowerCase().includes(searchText));

            return sameProject && sameType && sameDate && matchesSearch;
        });
    }, [reports, selectedProject, selectedProjectType, selectedDate, search]);

    // --------------------------------
    // EXPORT ALL CATEGORIES FOR SELECTED PROJECT
    // --------------------------------

    const getProjectWiseExportRows = () => projectWiseReports.map(item => ({
        projectName: item.project_name || selectedProject,
        category: item.progress_type === "QC" ? "QC EMP" : item.progress_type === "QA" ? "QA EMP" : item.progress_type || "Production",
        partName: item.part_no || "-",
        employeeName: item.employee_name || "-",
        employeeId: item.employee_id || "-",
        km: item.completed_km ?? 0,
        hours: item.hours ?? 0,
        polygonCount: item.polygon_count ?? 0,
        reportDate: item.report_date || "-",
        status: item.progress || "-",
        filePath: item.file_path || "-"
    }));

    const downloadProjectWiseCSV = () => {
        if (!selectedProject) {
            window.alert("Please select a project first.");
            return;
        }
        if (projectWiseReports.length === 0) {
            window.alert("No records available to export.");
            return;
        }

        const rows = getProjectWiseExportRows();
        const csvCell = value => `"${String(value ?? "").replace(/"/g, '""')}"`;
        const headers = ["Project Name", "Category", "Part Name", "Employee Name", "Employee ID", "KM", "Hours", "Polygon Count", "Report Date", "Status", "File Path"];
        const csvLines = [headers, ...rows.map(row => [
            row.projectName, row.category, row.partName, row.employeeName,
            row.employeeId, row.km, row.hours, row.polygonCount,
            row.reportDate, row.status, row.filePath
        ])];
        const csvContent = "\uFEFF" + csvLines.map(line => line.map(csvCell).join(",")).join("\r\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const safeProjectName = selectedProject.replace(/[^a-z0-9-_]+/gi, "_");
        link.href = url;
        link.download = `${safeProjectName}_all_employee_progress.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const downloadProjectWisePDF = () => {
        if (!selectedProject) {
            window.alert("Please select a project first.");
            return;
        }
        if (projectWiseReports.length === 0) {
            window.alert("No records available to export.");
            return;
        }

        const rows = getProjectWiseExportRows();
        const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[char]);
        const tableRows = rows.map(row => `
            <tr>
                <td>${escapeHTML(row.category)}</td>
                <td>${escapeHTML(row.partName)}</td>
                <td>${escapeHTML(row.employeeName)}</td>
                <td>${escapeHTML(row.employeeId)}</td>
                <td>${escapeHTML(row.km)}</td>
                <td>${escapeHTML(row.hours)}</td>
                <td>${escapeHTML(row.polygonCount)}</td>
                <td>${escapeHTML(row.reportDate)}</td>
                <td>${escapeHTML(row.status)}</td>
            </tr>
        `).join("");

        const printWindow = window.open("", "_blank", "width=1200,height=800");
        if (!printWindow) {
            window.alert("Please allow pop-ups for this site to generate the PDF.");
            return;
        }

        printWindow.document.write(`<!DOCTYPE html>
            <html>
            <head>
                <title>${escapeHTML(selectedProject)} - All Employee Progress</title>
                <meta charset="UTF-8" />
                <style>
                    @page { size: landscape; margin: 12mm; }
                    body { font-family: Arial, sans-serif; padding: 20px; color: #1f2937; }
                    h1 { margin: 0 0 8px; font-size: 22px; }
                    .meta { margin: 0 0 18px; color: #475569; }
                    table { width: 100%; border-collapse: collapse; font-size: 11px; }
                    th, td { border: 1px solid #cbd5e1; padding: 7px; text-align: left; }
                    th { background: #eef2ff; }
                    tr { page-break-inside: avoid; }
                    @media print { body { padding: 0; } }
                </style>
            </head>
            <body>
                <h1>Project-wise All Employee Progress Report</h1>
                <p class="meta"><strong>Project:</strong> ${escapeHTML(selectedProject)} &nbsp; | &nbsp; <strong>Total Records:</strong> ${rows.length} &nbsp; | &nbsp; <strong>Categories:</strong> Production, QC EMP, QA EMP</p>
                <table>
                    <thead><tr><th>Category</th><th>Part Name</th><th>Employee Name</th><th>Employee ID</th><th>KM</th><th>Hours</th><th>Polygon Count</th><th>Report Date</th><th>Status</th></tr></thead>
                    <tbody>${tableRows}</tbody>
                </table>
                <script>window.onload = function () { window.focus(); window.print(); };<\/script>
            </body>
            </html>`);
        printWindow.document.close();
    };

    const renderProjectWise = () => (
        <>
            <div className="team-page-heading">
                <h2>Project-wise Employee Progress</h2>
                <p>Select a project, then choose Production, QC EMP or QA EMP to view its employee records</p>
            </div>

            <section className="team-content-card">
                <h3>Project Names</h3>
                {projectNames.length > 0 ? (
                    <div className="project-wise-project-list">
                        {projectNames.map(projectName => (
                            <button
                                key={projectName}
                                type="button"
                                className={selectedProject === projectName ? "project-wise-project-btn active" : "project-wise-project-btn"}
                                onClick={() => {
                                    setSelectedProject(projectName);
                                    setSelectedProjectType("Production");
                                }}
                            >
                                {projectName}
                            </button>
                        ))}
                    </div>
                ) : (
                    <p className="team-empty">No project names found in employee reports.</p>
                )}
            </section>

            {selectedProject && (
                <section className="team-content-card">
                    <div className="team-page-heading">
                        <h3>{selectedProject}</h3>
                        <p>Select a progress category to view its employee records</p>
                    </div>

                    <div className="project-wise-type-list">
                        {[
                            { label: "Production", value: "Production" },
                            { label: "QC EMP", value: "QC" },
                            { label: "QA EMP", value: "QA" }
                        ].map(category => (
                            <button
                                key={category.value}
                                type="button"
                                className={selectedProjectType === category.value ? "project-wise-type-btn active" : "project-wise-type-btn"}
                                onClick={() => setSelectedProjectType(category.value)}
                            >
                                {category.label}
                            </button>
                        ))}
                    </div>

                    <div className="team-table-wrapper">
                        <table className="team-report-table project-wise-table">
                            <thead>
                                <tr>
                                    <th>Part Name</th>
                                    <th>EMP Name</th>
                                    <th>KM</th>
                                    <th>Send</th>
                                </tr>
                            </thead>
                            <tbody>
                                {projectWiseReports.length > 0 ? (
                                    projectWiseReports.map(item => (
                                        <tr key={item.id}>
                                            <td>{item.part_no || "-"}</td>
                                            <td>{item.employee_name || "-"}</td>
                                            <td>{item.completed_km ?? 0}</td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="team-send-btn"
                                                    onClick={() => openSendPopup(item, item.employee_name || "")}
                                                    disabled={!item.file_path}
                                                    title={!item.file_path ? "No file path available" : "Send file to employee"}
                                                >
                                                    Send
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="4" className="team-empty">
                                            No {selectedProjectType === "QC" ? "QC EMP" : selectedProjectType === "QA" ? "QA EMP" : "Production"} records found for this project.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </>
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
    // DOCUMENTS: PROJECT-WISE REPORTS AND EXPORTS
    // --------------------------------

    const documentProjectReports = useMemo(() => {
        if (!selectedDocumentProject) return [];
        return reports.filter(item =>
            String(item.project_name || "").trim() === selectedDocumentProject
        );
    }, [reports, selectedDocumentProject]);

    const downloadDocumentProjectCSV = () => {
        if (!selectedDocumentProject || documentProjectReports.length === 0) {
            window.alert("No records available for this project.");
            return;
        }

        const headers = ["Project Name", "Category", "Part Name", "Employee Name", "Employee ID", "KM", "Hours", "Polygon Count", "Report Date", "Status", "File Path"];
        const cell = value => `"${String(value ?? "").replace(/"/g, '""')}"`;
        const lines = [headers, ...documentProjectReports.map(item => [
            item.project_name || selectedDocumentProject,
            item.progress_type === "QC" ? "QC EMP" : item.progress_type === "QA" ? "QA EMP" : item.progress_type || "Production",
            item.part_no || "-", item.employee_name || "-", item.employee_id || "-",
            item.completed_km ?? 0, item.hours ?? 0, item.polygon_count ?? 0,
            item.report_date || "-", item.progress || "-", item.file_path || "-"
        ])];
        const csv = "\uFEFF" + lines.map(row => row.map(cell).join(",")).join("\r\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const safeName = selectedDocumentProject.replace(/[^a-z0-9-_]+/gi, "_");
        link.href = url;
        link.download = `${safeName}_employee_documents.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const downloadDocumentProjectPDF = () => {
        if (!selectedDocumentProject || documentProjectReports.length === 0) {
            window.alert("No records available for this project.");
            return;
        }
        const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[char]);
        const rows = documentProjectReports.map(item => `
            <tr>
                <td>${escapeHTML(item.progress_type === "QC" ? "QC EMP" : item.progress_type === "QA" ? "QA EMP" : item.progress_type || "Production")}</td>
                <td>${escapeHTML(item.part_no || "-")}</td>
                <td>${escapeHTML(item.employee_name || "-")}</td>
                <td>${escapeHTML(item.employee_id || "-")}</td>
                <td>${escapeHTML(item.completed_km ?? 0)}</td>
                <td>${escapeHTML(item.hours ?? 0)}</td>
                <td>${escapeHTML(item.polygon_count ?? 0)}</td>
                <td>${escapeHTML(item.report_date || "-")}</td>
                <td>${escapeHTML(item.progress || "-")}</td>
            </tr>`).join("");
        const printWindow = window.open("", "_blank", "width=1200,height=800");
        if (!printWindow) {
            window.alert("Please allow pop-ups to generate the PDF.");
            return;
        }
        printWindow.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${escapeHTML(selectedDocumentProject)} Documents</title>
            <style>@page{size:landscape;margin:12mm}body{font-family:Arial,sans-serif;padding:20px;color:#1f2937}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left}th{background:#eef2ff}h2{margin-bottom:6px}</style>
            </head><body><h2>Project Employee Documents</h2><p><b>Project:</b> ${escapeHTML(selectedDocumentProject)} | <b>Total records:</b> ${documentProjectReports.length}</p>
            <table><thead><tr><th>Category</th><th>Part Name</th><th>Employee Name</th><th>Employee ID</th><th>KM</th><th>Hours</th><th>Polygon Count</th><th>Report Date</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>
            <script>window.onload=function(){window.focus();window.print();};<\/script></body></html>`);
        printWindow.document.close();
    };

    const renderDocuments = () => (
        <>
            <div className="team-page-heading">
                <h2>Documents</h2>
                <p>Select a project to view and download its employee progress documents</p>
            </div>
            <section className="team-content-card">
                <h3>All Project Names</h3>
                {projectNames.length ? (
                    <div className="project-wise-project-list">
                        {projectNames.map(projectName => (
                            <button
                                key={projectName}
                                type="button"
                                className={selectedDocumentProject === projectName ? "project-wise-project-btn active" : "project-wise-project-btn"}
                                onClick={() => setSelectedDocumentProject(projectName)}
                            >
                                {projectName}
                            </button>
                        ))}
                    </div>
                ) : <p className="team-empty">No project names found.</p>}
            </section>
            {selectedDocumentProject && (
                <section className="team-content-card">
                    <div className="team-page-heading">
                        <h3>{selectedDocumentProject}</h3>
                        <p>{documentProjectReports.length} employee progress records across Production, QC EMP and QA EMP</p>
                    </div>
                    <div className="document-download-actions">
                        <button
                            type="button"
                            className="document-download-btn document-pdf-btn"
                            onClick={downloadDocumentProjectPDF}
                        >
                            Download PDF
                        </button>
                        <button
                            type="button"
                            className="document-download-btn document-csv-btn"
                            onClick={downloadDocumentProjectCSV}
                        >
                            Download CSV
                        </button>
                    </div>
                    <div className="team-table-wrapper">
                        <table className="team-report-table project-wise-table">
                            <thead><tr><th>Category</th><th>Part Name</th><th>Employee Name</th><th>Employee ID</th><th>KM</th><th>Hours</th><th>Polygon Count</th><th>Report Date</th><th>Status</th></tr></thead>
                            <tbody>
                                {documentProjectReports.length ? documentProjectReports.map(item => (
                                    <tr key={item.id}>
                                        <td>{item.progress_type === "QC" ? "QC EMP" : item.progress_type === "QA" ? "QA EMP" : item.progress_type || "Production"}</td>
                                        <td>{item.part_no || "-"}</td>
                                        <td>{item.employee_name || "-"}</td>
                                        <td>{item.employee_id || "-"}</td>
                                        <td>{item.completed_km ?? 0}</td>
                                        <td>{item.hours ?? 0}</td>
                                        <td>{item.polygon_count ?? 0}</td>
                                        <td>{item.report_date || "-"}</td>
                                        <td>{item.progress || "-"}</td>
                                    </tr>
                                )) : <tr><td colSpan="9" className="team-empty">No records found for this project.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </>
    );

    // --------------------------------
    // EMPLOYEE PROJECTS PAGE
    // --------------------------------

    const renderEmployeeProjects = () => (
        <>
            <div className="team-page-heading">
                <h2>Employee Projects</h2>
                <p>View the unique projects worked on by each employee.</p>
            </div>

            <div className="team-stats-grid">
                <div className="team-stat-card">
                    <span>Total Employees</span>
                    <h2>{employeeProjectSummary.length}</h2>
                </div>
                <div className="team-stat-card">
                    <span>Total Projects</span>
                    <h2>{projectNames.length}</h2>
                </div>
            </div>

            <section className="team-content-card">
                <h3>Employee-wise Project Details</h3>
                <div className="team-table-wrapper">
                    <table className="team-report-table">
                        <thead>
                            <tr>
                                <th>Sl. No.</th>
                                <th>Employee Name</th>
                                <th>Employee ID</th>
                                <th>Total Projects</th>
                                <th>Project Names</th>
                            </tr>
                        </thead>
                        <tbody>
                            {employeeProjectSummary.length > 0 ? (
                                employeeProjectSummary.map((employee, index) => (
                                    <tr key={`${employee.employee_id}-${index}`}>
                                        <td>{index + 1}</td>
                                        <td>{employee.employee_name}</td>
                                        <td>{employee.employee_id}</td>
                                        <td>{employee.total_projects}</td>
                                        <td>
                                            {employee.project_names.length > 0
                                                ? employee.project_names.join(", ")
                                                : "No project assigned"}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="5" className="team-empty">
                                        No employee project records found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </>
    );

    // --------------------------------
    // PAGE CONTENT
    // --------------------------------

    const renderContent = () => {
        if (activeTab === "Home") {
            return renderHome();
        }

        if (activeTab === "AI Insights") {
            return (
                <AIInsights
                    reports={reports}
                    employees={employees}
                    token={token}
                />
            );
        }

        if (activeTab === "Analysis") {
            return renderAnalysis();
        }

        if (activeTab === "Project Wise") {
            return renderProjectWise();
        }

        if (activeTab === "Documents") {
            return renderDocuments();
        }

        if (activeTab === "Employee Projects") {
            return renderEmployeeProjects();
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
