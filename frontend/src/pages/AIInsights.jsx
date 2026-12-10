
import React, { useMemo, useState } from "react";
import "../css/AIInsights.css";

const AIInsights = ({ reports = [], employees = [] }) => {
    const [chatQuestion, setChatQuestion] = useState("");
    const [chatMessages, setChatMessages] = useState([
        {
            type: "bot",
            text: "Hello! I am your Employee Performance Assistant. Ask me about employee KM, pending projects, Production vs QC, or weekly reports."
        }
    ]);

    // Safely convert report dates
    const parseReportDate = (value) => {
        if (!value) return null;

        const date = new Date(value);

        return Number.isNaN(date.getTime()) ? null : date;
    };

    // Dashboard calculations
    const insights = useMemo(() => {
        const employeeMap = {};

        reports.forEach((report) => {
            const id =
                report.employee_id ||
                report.employee_name ||
                "Unknown";

            if (!employeeMap[id]) {
                employeeMap[id] = {
                    name: report.employee_name || "Unknown",
                    employeeId: report.employee_id || "-",
                    totalKM: 0,
                    totalHours: 0,
                    reportCount: 0,
                    projects: new Set(),
                    categories: new Set()
                };
            }

            employeeMap[id].totalKM +=
                Number(report.completed_km) || 0;

            employeeMap[id].totalHours +=
                Number(report.hours) || 0;

            employeeMap[id].reportCount += 1;

            if (report.project_name) {
                employeeMap[id].projects.add(report.project_name);
            }

            if (report.progress_type) {
                employeeMap[id].categories.add(report.progress_type);
            }
        });

        const employeeStats = Object.values(employeeMap).map((emp) => ({
            ...emp,
            totalProjects: emp.projects.size,
            projects: Array.from(emp.projects),
            categories: Array.from(emp.categories),
            averageKM:
                emp.totalHours > 0
                    ? (emp.totalKM / emp.totalHours).toFixed(2)
                    : "0.00"
        }));

        employeeStats.sort((a, b) => b.totalKM - a.totalKM);

        const totalKM = reports.reduce(
            (sum, report) =>
                sum + (Number(report.completed_km) || 0),
            0
        );

        const totalHours = reports.reduce(
            (sum, report) =>
                sum + (Number(report.hours) || 0),
            0
        );

        const projectNames = [
            ...new Set(
                reports
                    .map((report) => report.project_name)
                    .filter(Boolean)
            )
        ];

        const qcCount = reports.filter(
            (report) =>
                String(report.progress_type || "").toLowerCase() === "qc"
        ).length;

        const qaCount = reports.filter(
            (report) =>
                String(report.progress_type || "").toLowerCase() === "qa"
        ).length;

        const productionCount = reports.filter(
            (report) =>
                String(report.progress_type || "").toLowerCase() === "production"
        ).length;

        const pendingCount = reports.filter((report) => {
            const status = String(report.progress || "").toLowerCase();

            return (
                status === "ip" ||
                status.includes("progress") ||
                status.includes("pending")
            );
        }).length;

        return {
            employeeStats,
            totalKM,
            totalHours,
            projectCount: projectNames.length,
            employeeCount: employeeStats.length,
            qcCount,
            qaCount,
            productionCount,
            pendingCount,
            topEmployee: employeeStats[0] || null,
            averageKMPerHour:
                totalHours > 0
                    ? (totalKM / totalHours).toFixed(2)
                    : "0.00"
        };
    }, [reports]);

    // AI Assistant answer generation
    const getAIAnswer = (question) => {
        const q = question.toLowerCase().trim();
        const now = new Date();

        // Current month reports
        const monthlyReports = reports.filter((report) => {
            const date = parseReportDate(report.report_date);

            return (
                date &&
                date.getMonth() === now.getMonth() &&
                date.getFullYear() === now.getFullYear()
            );
        });

        // Current week starts on Monday
        const startOfWeek = new Date(now);
        startOfWeek.setHours(0, 0, 0, 0);

        const day = startOfWeek.getDay();

        startOfWeek.setDate(
            startOfWeek.getDate() - (day === 0 ? 6 : day - 1)
        );

        const weeklyReports = reports.filter((report) => {
            const date = parseReportDate(report.report_date);

            return date && date >= startOfWeek && date <= now;
        });

        // 1. Highest KM employee this month
        if (
            q.includes("highest") ||
            q.includes("top employee") ||
            q.includes("most km")
        ) {
            if (monthlyReports.length === 0) {
                return "No reports were found for the current month.";
            }

            const employeeTotals = {};

            monthlyReports.forEach((report) => {
                const employeeName =
                    report.employee_name || "Unknown";

                employeeTotals[employeeName] =
                    (employeeTotals[employeeName] || 0) +
                    (Number(report.completed_km) || 0);
            });

            const topEmployee = Object.entries(employeeTotals)
                .sort((a, b) => b[1] - a[1])[0];

            return (
                `🏆 Top employee this month:\n` +
                `${topEmployee[0]}\n` +
                `Completed KM: ${topEmployee[1].toFixed(2)} KM`
            );
        }

        // 2. Project with most pending reports
        if (
            q.includes("pending") ||
            q.includes("delay") ||
            q.includes("incomplete")
        ) {
            const pendingReports = reports.filter((report) => {
                const status = String(
                    report.progress || ""
                ).toLowerCase();

                return (
                    status === "ip" ||
                    status.includes("progress") ||
                    status.includes("pending")
                );
            });

            if (pendingReports.length === 0) {
                return "No pending or in-progress reports were found.";
            }

            const projectTotals = {};

            pendingReports.forEach((report) => {
                const project =
                    report.project_name || "Unknown Project";

                projectTotals[project] =
                    (projectTotals[project] || 0) + 1;
            });

            const topProject = Object.entries(projectTotals)
                .sort((a, b) => b[1] - a[1])[0];

            return (
                `⚠️ Project with the most pending reports:\n` +
                `${topProject[0]}\n` +
                `Pending reports: ${topProject[1]}`
            );
        }

        // 3. Production vs QC comparison
        if (
            (q.includes("production") && q.includes("qc")) ||
            q.includes("compare")
        ) {
            const productionReports = reports.filter(
                (report) =>
                    String(report.progress_type || "").toLowerCase() ===
                    "production"
            );

            const qcReports = reports.filter(
                (report) =>
                    String(report.progress_type || "").toLowerCase() ===
                    "qc"
            );

            const productionKM = productionReports.reduce(
                (sum, report) =>
                    sum + (Number(report.completed_km) || 0),
                0
            );

            const qcKM = qcReports.reduce(
                (sum, report) =>
                    sum + (Number(report.completed_km) || 0),
                0
            );

            return (
                `📊 Production vs QC Comparison\n\n` +
                `PRODUCTION\n` +
                `Reports: ${productionReports.length}\n` +
                `Completed KM: ${productionKM.toFixed(2)}\n\n` +
                `QC\n` +
                `Reports: ${qcReports.length}\n` +
                `Completed KM: ${qcKM.toFixed(2)}\n\n` +
                `These figures are calculated from the available dashboard reports.`
            );
        }

        // 4. Weekly employee performance report
        if (
            q.includes("weekly") ||
            q.includes("this week") ||
            q.includes("week report")
        ) {
            if (weeklyReports.length === 0) {
                return "No employee reports were found for this week.";
            }

            const employeeTotals = {};

            weeklyReports.forEach((report) => {
                const name = report.employee_name || "Unknown";

                if (!employeeTotals[name]) {
                    employeeTotals[name] = {
                        km: 0,
                        reportCount: 0
                    };
                }

                employeeTotals[name].km +=
                    Number(report.completed_km) || 0;

                employeeTotals[name].reportCount += 1;
            });

            const totalKM = weeklyReports.reduce(
                (sum, report) =>
                    sum + (Number(report.completed_km) || 0),
                0
            );

            const employeeSummary = Object.entries(employeeTotals)
                .sort((a, b) => b[1].km - a[1].km)
                .map(
                    ([name, data]) =>
                        `${name}: ${data.km.toFixed(2)} KM ` +
                        `(${data.reportCount} reports)`
                )
                .join("\n");

            return (
                `📅 Weekly Employee Performance Report\n\n` +
                `Total reports: ${weeklyReports.length}\n` +
                `Total completed KM: ${totalKM.toFixed(2)} KM\n\n` +
                `Employee Performance:\n${employeeSummary}`
            );
        }

        return (
            "I can help you with these questions:\n\n" +
            "1. Which employee completed the highest KM this month?\n" +
            "2. Which project has the most pending work?\n" +
            "3. Compare Production and QC performance.\n" +
            "4. Generate this week's employee performance report."
        );
    };

    // Send question to assistant
    const handleAskAI = (e) => {
        e.preventDefault();

        const question = chatQuestion.trim();

        if (!question) return;

        const answer = getAIAnswer(question);

        setChatMessages((previous) => [
            ...previous,
            {
                type: "user",
                text: question
            },
            {
                type: "bot",
                text: answer
            }
        ]);

        setChatQuestion("");
    };

    // Suggested questions
    const suggestedQuestions = [
        "Which employee completed the highest KM this month?",
        "Which project has the most pending work?",
        "Compare Production and QC performance.",
        "Generate this week's employee performance report."
    ];

    return (
        <div className="ai-page">

            {/* Page Heading */}
            <div className="ai-heading">
                <div>
                    <h2>🤖 AI Insights Dashboard</h2>
                    <p>
                        Employee productivity and project performance analysis
                    </p>
                </div>

                <span className="ai-live">
                    Report Analysis
                </span>
            </div>

            {/* Dashboard Statistics */}
            <div className="ai-stats">

                <div className="ai-card">
                    <span>Total Employees</span>
                    <h2>{insights.employeeCount}</h2>
                </div>

                <div className="ai-card">
                    <span>Total Projects</span>
                    <h2>{insights.projectCount}</h2>
                </div>

                <div className="ai-card">
                    <span>Completed KM</span>
                    <h2>{insights.totalKM.toFixed(2)}</h2>
                </div>

                <div className="ai-card">
                    <span>Total Working Hours</span>
                    <h2>{insights.totalHours.toFixed(2)}</h2>
                </div>

            </div>

            {/* Work Category Summary */}
            <div className="ai-section">
                <h3>📊 Work Category Summary</h3>

                <div className="ai-category-grid">

                    <div>
                        <span>Production Reports</span>
                        <strong>{insights.productionCount}</strong>
                    </div>

                    <div>
                        <span>QC Reports</span>
                        <strong>{insights.qcCount}</strong>
                    </div>

                    <div>
                        <span>QA Reports</span>
                        <strong>{insights.qaCount}</strong>
                    </div>

                    <div>
                        <span>In Progress Reports</span>
                        <strong>{insights.pendingCount}</strong>
                    </div>

                </div>
            </div>

            {/* Top Employee */}
            <div className="ai-section">
                <h3>🏆 Top Employee Performance</h3>

                {insights.topEmployee ? (
                    <div className="ai-top-employee">

                        <div>
                            <h3>{insights.topEmployee.name}</h3>
                            <p>
                                Employee ID: {insights.topEmployee.employeeId}
                            </p>
                        </div>

                        <div>
                            <strong>
                                {insights.topEmployee.totalKM.toFixed(2)} KM
                            </strong>
                            <p>Completed work</p>
                        </div>

                    </div>
                ) : (
                    <p>No employee reports available.</p>
                )}
            </div>

            {/* Automated Insights */}
            <div className="ai-section">
                <h3>💡 Automated Insights</h3>

                {reports.length === 0 ? (
                    <p>No report data is available for analysis.</p>
                ) : (
                    <ul className="ai-insight-list">

                        <li>
                            {insights.employeeCount} employees have submitted reports.
                        </li>

                        <li>
                            {insights.projectCount} different projects are represented in the reports.
                        </li>

                        <li>
                            Average completed work is{" "}
                            {insights.averageKMPerHour} KM per working hour.
                        </li>

                        <li>
                            {insights.pendingCount} reports appear to be in progress.
                        </li>

                        <li>
                            {insights.topEmployee
                                ? `${insights.topEmployee.name} has the highest total completed KM in the available reports.`
                                : "No top employee can be identified yet."}
                        </li>

                    </ul>
                )}

                <p className="ai-note">
                    These are automatic data-based insights, not predictions
                    from a trained AI model.
                </p>
            </div>

            {/* Employee Performance Details */}
            <div className="ai-section">
                <h3>👥 Employee Performance Details</h3>

                <div className="ai-table-wrapper">
                    <table className="ai-table">

                        <thead>
                            <tr>
                                <th>Employee Name</th>
                                <th>Employee ID</th>
                                <th>Projects</th>
                                <th>Completed KM</th>
                                <th>Hours</th>
                                <th>KM / Hour</th>
                            </tr>
                        </thead>

                        <tbody>
                            {insights.employeeStats.map((emp) => (
                                <tr key={emp.employeeId + emp.name}>
                                    <td>{emp.name}</td>
                                    <td>{emp.employeeId}</td>
                                    <td>{emp.totalProjects}</td>
                                    <td>{emp.totalKM.toFixed(2)}</td>
                                    <td>{emp.totalHours.toFixed(2)}</td>
                                    <td>{emp.averageKM}</td>
                                </tr>
                            ))}
                        </tbody>

                    </table>

                    {insights.employeeStats.length === 0 && (
                        <p className="ai-empty">
                            No employee data found.
                        </p>
                    )}
                </div>
            </div>

            {/* AI Chat Assistant */}
            <div className="ai-section ai-chat-section">

                <h3>🤖 AI Employee Assistant</h3>

                <p className="ai-chat-description">
                    Ask questions about employee performance and project reports.
                </p>

                {/* Suggested Questions */}
                <div className="ai-chat-suggestions">

                    {suggestedQuestions.map((question, index) => (
                        <button
                            type="button"
                            key={index}
                            className="ai-suggestion"
                            onClick={() => setChatQuestion(question)}
                        >
                            {question}
                        </button>
                    ))}

                </div>

                {/* Chat Messages */}
                <div className="ai-chat-messages">

                    {chatMessages.map((message, index) => (
                        <div
                            key={index}
                            className={`ai-chat-message ${message.type}`}
                        >
                            <strong>
                                {message.type === "bot"
                                    ? "🤖 AI Assistant"
                                    : "You"}
                            </strong>

                            <p>{message.text}</p>
                        </div>
                    ))}

                </div>

                {/* Chat Input */}
                <form
                    className="ai-chat-form"
                    onSubmit={handleAskAI}
                >

                    <input
                        type="text"
                        value={chatQuestion}
                        onChange={(e) => setChatQuestion(e.target.value)}
                        placeholder="Ask about employees or projects..."
                    />

                    <button type="submit">
                        Ask AI ➤
                    </button>

                </form>

                <p className="ai-note">
                    Assistant answers are generated from the reports currently
                    loaded in the dashboard.
                </p>

            </div>

        </div>
    );
};

export default AIInsights;
