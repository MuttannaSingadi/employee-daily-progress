
import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../css/EmpDashboard.css";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api";

function getLocalDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

const initialForm = () => ({
    project_name: "",
    part_no: "",
    completed_km: "",
    hours: "",
    polygon_count: "",
    file_path: "",
    report_date: getLocalDate(),
    progress: "IP",
    progress_type: "Production"
});

function EmployeeDashboard() {
    const navigate = useNavigate();

    const user = JSON.parse(
        localStorage.getItem("user") || "null"
    );

    const token = localStorage.getItem("access_token");

    const [reports, setReports] = useState([]);
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);
    const [receivedFiles, setReceivedFiles] = useState([]);
    const [receivedFilesLoading, setReceivedFilesLoading] = useState(false);

    const [form, setForm] = useState(initialForm());

    const authHeaders = {
        Authorization: `Bearer ${token}`
    };

    // --------------------------------
    // FETCH FILES SENT BY TEAM LEADER
    // --------------------------------

    const fetchReceivedFiles = async () => {
        try {
            setReceivedFilesLoading(true);

            const response = await axios.get(
                `${API}/employee/received-files`,
                { headers: authHeaders }
            );

            setReceivedFiles(response.data.received_files || []);
        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to load files received from Team Leader"
            );
        } finally {
            setReceivedFilesLoading(false);
        }
    };

    // --------------------------------
    // FETCH EMPLOYEE PROGRESS RECORDS
    // --------------------------------

    const fetchReports = async () => {
        try {
            const response = await axios.get(
                `${API}/progress`,
                { headers: authHeaders }
            );

            setReports(response.data.reports || []);

        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to load progress records"
            );
        }
    };

    useEffect(() => {
        if (!token || !user) {
            navigate("/login");
            return;
        }

        if (user.role !== "employee") {
            navigate("/login");
            return;
        }

        fetchReports();
        fetchReceivedFiles();
    }, []);

    // --------------------------------
    // HANDLE FORM INPUT CHANGES
    // --------------------------------

    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((previousForm) => ({
            ...previousForm,
            [name]: value
        }));
    };

    // --------------------------------
    // EDIT PROGRESS RECORD
    // --------------------------------

    const handleEdit = (item) => {
        setEditingId(item.id);

        setForm({
            project_name: item.project_name || "",
            part_no: item.part_no || "",
            completed_km: String(item.completed_km ?? ""),
            hours: String(item.hours ?? ""),
            polygon_count: String(item.polygon_count ?? 0),
            file_path: item.file_path || "",
            report_date: item.report_date,
            progress: item.progress || "IP",
            progress_type: item.progress_type || "Production"
        });

        setMessage("");

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    // --------------------------------
    // CANCEL EDIT
    // --------------------------------

    const handleCancelEdit = () => {
        setEditingId(null);
        setForm(initialForm());
        setMessage("");
    };

    // --------------------------------
    // SUBMIT NEW OR UPDATE PROGRESS
    // --------------------------------

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");

        try {
            setLoading(true);

            const payload = {
                ...form,
                completed_km: Number(form.completed_km),
                hours: Number(form.hours),
                polygon_count: Number(form.polygon_count)
            };

            let response;

            if (editingId !== null) {
                // Update existing record
                response = await axios.put(
                    `${API}/progress/${editingId}`,
                    payload,
                    { headers: authHeaders }
                );
            } else {
                // Create new record
                response = await axios.post(
                    `${API}/progress`,
                    payload,
                    { headers: authHeaders }
                );
            }

            setMessage(
                response.data.message ||
                "Progress saved successfully"
            );

            setEditingId(null);
            setForm(initialForm());

            await fetchReports();

        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to save progress"
            );
        } finally {
            setLoading(false);
        }
    };

    // --------------------------------
    // DELETE PROGRESS RECORD
    // --------------------------------

    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this progress record?"
        );

        if (!confirmed) {
            return;
        }

        try {
            setDeletingId(id);
            setMessage("");

            const response = await axios.delete(
                `${API}/progress/${id}`,
                { headers: authHeaders }
            );

            setMessage(
                response.data.message ||
                "Progress deleted successfully"
            );

            if (editingId === id) {
                setEditingId(null);
                setForm(initialForm());
            }

            await fetchReports();

        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to delete progress"
            );
        } finally {
            setDeletingId(null);
        }
    };

    // --------------------------------
    // LOGOUT
    // --------------------------------

    const logout = () => {
        localStorage.removeItem("access_token");
        localStorage.removeItem("user");

        navigate("/login");
    };

    if (!user) {
        return null;
    }

    // --------------------------------
    // DASHBOARD UI
    // --------------------------------

    return (
        <div className="employee-dashboard">

            {/* Dashboard Header */}

            <header className="dashboard-header">

                <div>
                    <h2>Employee Daily Progress</h2>
                    <p>Work Progress Tracking System</p>
                </div>

                <button
                    className="logout-btn"
                    onClick={logout}
                >
                    Logout
                </button>

            </header>

            {/* Employee Information */}

            <section className="employee-info">

                <div>
                    <span>Employee Name</span>
                    <h3>{user.name}</h3>
                </div>

                <div>
                    <span>Employee ID</span>
                    <h3>{user.employee_id}</h3>
                </div>

            </section>

            {/* Daily Progress Form */}

            <section className="progress-card">

                <h3>
                    {editingId !== null
                        ? "Edit Daily Work Progress"
                        : "Enter Daily Work Progress"}
                </h3>

                {message && (
                    <p className="dashboard-message">
                        {message}
                    </p>
                )}

                <form onSubmit={handleSubmit}>

                    <div className="progress-form-grid">

                        {/* Project Name */}

                        <div>
                            <label>Project Name</label>

                            <input
                                type="text"
                                name="project_name"
                                value={form.project_name}
                                onChange={handleChange}
                                placeholder="Enter project name"
                                maxLength={150}
                                required
                            />
                        </div>

                        {/* Employee Name */}

                        <div>
                            <label>Employee Name</label>

                            <input
                                type="text"
                                value={user.name}
                                readOnly
                            />
                        </div>

                        {/* Part Number */}

                        <div>
                            <label>Part No</label>

                            <input
                                type="text"
                                name="part_no"
                                value={form.part_no}
                                onChange={handleChange}
                                placeholder="Enter part number"
                                maxLength={100}
                                required
                            />
                        </div>

                        {/* Completed KM */}

                        <div>
                            <label>Completed KM</label>

                            <input
                                type="number"
                                name="completed_km"
                                value={form.completed_km}
                                onChange={handleChange}
                                placeholder="Enter completed KM"
                                min="0"
                                step="0.01"
                                required
                            />
                        </div>

                        {/* Working Hours */}

                        <div>
                            <label>Time / Hours</label>

                            <input
                                type="number"
                                name="hours"
                                value={form.hours}
                                onChange={handleChange}
                                placeholder="Enter working hours"
                                min="0.01"
                                max="999.99"
                                step="0.01"
                                required
                            />
                        </div>

                        {/* Polygon Count */}

                        <div>
                            <label>Polygon Count / Point</label>

                            <input
                                type="number"
                                name="polygon_count"
                                value={form.polygon_count}
                                onChange={handleChange}
                                placeholder="Enter polygon count / point"
                                min="0"
                                step="1"
                                required
                            />
                        </div>

                        {/* File Path */}

                        <div>
                            <label>File Path</label>

                            <input
                                type="text"
                                name="file_path"
                                value={form.file_path}
                                onChange={handleChange}
                                placeholder="Enter file path"
                                maxLength={500}
                                required
                            />
                        </div>

                        {/* Date */}

                        <div>
                            <label>Date</label>

                            <input
                                type="date"
                                name="report_date"
                                value={form.report_date}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {/* Progress Type */}

                        <div>
                            <label>Progress Type</label>

                            <select
                                name="progress_type"
                                value={form.progress_type}
                                onChange={handleChange}
                                required
                            >
                                <option value="Production">
                                    Production
                                </option>

                                <option value="QC">
                                    QC
                                </option>

                                <option value="QA">
                                    QA
                                </option>
                            </select>
                        </div>

                        {/* Progress Status */}

                        <div>
                            <label>Progress Status</label>

                            <select
                                name="progress"
                                value={form.progress}
                                onChange={handleChange}
                                required
                            >
                                <option value="IP">
                                    IP - In Progress
                                </option>

                                <option value="COM">
                                    COM - Completed
                                </option>
                            </select>
                        </div>

                    </div>

                    {/* Submit and Cancel Buttons */}

                    <div className="form-actions">

                        <button
                            type="submit"
                            className="submit-btn"
                            disabled={loading}
                        >
                            {loading
                                ? "Saving..."
                                : editingId !== null
                                    ? "Update Progress"
                                    : "Submit Progress"}
                        </button>

                        {editingId !== null && (
                            <button
                                type="button"
                                className="cancel-edit-btn"
                                onClick={handleCancelEdit}
                                disabled={loading}
                            >
                                Cancel Edit
                            </button>
                        )}

                    </div>

                </form>

            </section>

            {/* Files Sent by Team Leader */}

            <section className="progress-card">

                <h3>Files Received from Team Leader</h3>

                <div className="table-container">

                    <table className="progress-table">

                        <thead>
                            <tr>
                                <th>Project Name</th>
                                <th>Part No</th>
                                <th>File Path</th>
                                <th>Sent By</th>
                                <th>Received Date & Time</th>
                            </tr>
                        </thead>

                        <tbody>
                            {receivedFilesLoading ? (
                                <tr>
                                    <td colSpan="5">Loading received files...</td>
                                </tr>
                            ) : receivedFiles.length > 0 ? (
                                receivedFiles.map((file) => (
                                    <tr key={file.id}>
                                        <td>{file.project_name}</td>
                                        <td>{file.part_no}</td>
                                        <td>{file.file_path}</td>
                                        <td>{file.sender_name}</td>
                                        <td>
                                            {file.sent_at
                                                ? new Date(file.sent_at).toLocaleString()
                                                : "-"}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="5">
                                        No files received from Team Leader.
                                    </td>
                                </tr>
                            )}
                        </tbody>

                    </table>

                </div>

                <button
                    type="button"
                    className="submit-btn"
                    onClick={fetchReceivedFiles}
                    disabled={receivedFilesLoading}
                >
                    {receivedFilesLoading ? "Refreshing..." : "Refresh Received Files"}
                </button>

            </section>

            {/* Previous Progress Records */}

            <section className="progress-card">

                <h3>My Daily Progress Records</h3>

                <div className="table-container">

                    <table className="progress-table">

                        <thead>
                            <tr>
                                <th>Project Name</th>
                                <th>Employee Name</th>
                                <th>Part No</th>
                                <th>Completed KM</th>
                                <th>Hours</th>
                                <th>Polygon Count / Point</th>
                                <th>File Path</th>
                                <th>Date</th>
                                <th>Progress Type</th>
                                <th>Progress Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>

                            {reports.length > 0 ? (

                                reports.map((item) => (

                                    <tr key={item.id}>

                                        <td>{item.project_name}</td>

                                        <td>{item.employee_name}</td>

                                        <td>{item.part_no}</td>

                                        <td>{item.completed_km}</td>

                                        <td>{item.hours}</td>

                                        <td>{item.polygon_count}</td>

                                        <td>{item.file_path}</td>

                                        <td>{item.report_date}</td>

                                        <td>{item.progress_type}</td>

                                        <td>
                                            <span
                                                className={
                                                    item.progress === "COM"
                                                        ? "status-com"
                                                        : "status-ip"
                                                }
                                            >
                                                {item.progress}
                                            </span>
                                        </td>

                                        {/* Edit and Delete Actions */}

                                        <td>
                                            <div className="table-actions">

                                                <button
                                                    type="button"
                                                    className="edit-btn"
                                                    onClick={() => handleEdit(item)}
                                                    disabled={deletingId === item.id}
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    type="button"
                                                    className="delete-btn"
                                                    onClick={() => handleDelete(item.id)}
                                                    disabled={deletingId === item.id}
                                                >
                                                    {deletingId === item.id
                                                        ? "Deleting..."
                                                        : "Delete"}
                                                </button>

                                            </div>
                                        </td>

                                    </tr>

                                ))

                            ) : (

                                <tr>
                                    <td colSpan="11">
                                        No progress records found
                                    </td>
                                </tr>

                            )}

                        </tbody>

                    </table>

                </div>

            </section>

        </div>
    );
}

export default EmployeeDashboard;
