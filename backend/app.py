
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    jwt_required,
    get_jwt_identity
)
from sqlalchemy import select
from datetime import timedelta, datetime, date
from dotenv import load_dotenv
from decimal import Decimal, InvalidOperation
from models import db, User, ProgressEntry, FileShare
import os
import json
from openai import OpenAI

# --------------------------------
# LOAD ENVIRONMENT VARIABLES
# --------------------------------

load_dotenv()

app = Flask(__name__)

# Frontend connection
CORS(
    app,
    resources={
        r"/api/*": {
            "origins": [
                "http://localhost:5173",
                "https://employee-daily-progress.vercel.app"
            ],
            "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization"]
        }
    }
)

# --------------------------------
# DATABASE CONFIGURATION
# --------------------------------

DATABASE_URL = os.getenv("DATABASE_URL")
SECRET_KEY = os.getenv("SECRET_KEY")

if not DATABASE_URL or not SECRET_KEY:
    raise RuntimeError(
        "DATABASE_URL or SECRET_KEY missing in .env"
    )

app.config["SQLALCHEMY_DATABASE_URI"] = DATABASE_URL
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

# Check pooled PostgreSQL connections before using them and recycle old connections.
app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {
    "pool_pre_ping": True,
    "pool_recycle": 300
}

app.config["SECRET_KEY"] = SECRET_KEY
app.config["JWT_SECRET_KEY"] = SECRET_KEY
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=8)

# Initialize extensions
db.init_app(app)
jwt = JWTManager(app)


# --------------------------------
# HOME API
# --------------------------------

@app.route("/")
def home():
    return jsonify({
        "message": "Employee Daily Progress API is running!"
    })


# --------------------------------
# DATABASE TEST API
# --------------------------------

@app.route("/test-db")
def test_db():
    try:
        db.session.execute(db.text("SELECT 1"))

        return jsonify({
            "database": "Connected successfully"
        })

    except Exception:
        db.session.rollback()
        app.logger.exception("Database connection failed")

        return jsonify({
            "database": "Connection failed"
        }), 500


# --------------------------------
# EMPLOYEE REGISTRATION API
# --------------------------------

@app.route("/api/auth/register", methods=["POST"])
def register():

    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    employee_id = str(
        data.get("employee_id", "")
    ).strip().upper()

    password = data.get("password", "")

    if not name or not employee_id or not password:
        return jsonify({
            "message": "All fields are required"
        }), 400

    if len(name) > 100 or len(employee_id) > 50:
        return jsonify({
            "message": "Name or Employee ID is too long"
        }), 400

    if len(password) < 8:
        return jsonify({
            "message": "Password must contain at least 8 characters"
        }), 400

    existing_user = db.session.execute(
        select(User).where(
            User.employee_id == employee_id
        )
    ).scalar_one_or_none()

    if existing_user:
        return jsonify({
            "message": "Employee ID already registered"
        }), 409

    user = User(
        name=name,
        employee_id=employee_id,
        role="employee"
    )

    user.set_password(password)

    try:
        db.session.add(user)
        db.session.commit()

        return jsonify({
            "message": "Employee registered successfully",
            "user": user.to_dict()
        }), 201

    except Exception:
        db.session.rollback()
        app.logger.exception("Registration error")

        return jsonify({
            "message": "Unable to register employee"
        }), 500


# --------------------------------
# TEAM LEADER REGISTRATION API
# --------------------------------

@app.route("/api/auth/register-team-leader", methods=["POST"])
def register_team_leader():

    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    employee_id = str(
        data.get("employee_id", "")
    ).strip().upper()

    password = data.get("password", "")
    registration_code = data.get("registration_code", "")

    if not name or not employee_id or not password or not registration_code:
        return jsonify({
            "message": "All fields are required"
        }), 400

    if len(name) > 100 or len(employee_id) > 50:
        return jsonify({
            "message": "Name or ID is too long"
        }), 400

    if len(password) < 8:
        return jsonify({
            "message": "Password must contain at least 8 characters"
        }), 400

    expected_code = os.getenv("TEAM_LEADER_REGISTRATION_CODE")

    if not expected_code or registration_code != expected_code:
        return jsonify({
            "message": "Invalid Team Leader registration code"
        }), 403

    existing_user = db.session.execute(
        select(User).where(
            User.employee_id == employee_id
        )
    ).scalar_one_or_none()

    if existing_user:
        return jsonify({
            "message": "Employee ID or Team Leader ID already exists"
        }), 409

    user = User(
        name=name,
        employee_id=employee_id,
        role="team_leader"
    )

    user.set_password(password)

    try:
        db.session.add(user)
        db.session.commit()

        return jsonify({
            "message": "Team Leader registered successfully",
            "user": user.to_dict()
        }), 201

    except Exception:
        db.session.rollback()
        app.logger.exception("Team Leader registration failed")

        return jsonify({
            "message": "Registration failed"
        }), 500


# --------------------------------
# EMPLOYEE LOGIN API
# --------------------------------

@app.route("/api/auth/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    employee_id = str(
        data.get("employee_id", "")
    ).strip().upper()

    password = data.get("password", "")

    if not employee_id or not password:
        return jsonify({
            "message": "Employee ID and password are required"
        }), 400

    user = db.session.execute(
        select(User).where(
            User.employee_id == employee_id
        )
    ).scalar_one_or_none()

    if not user or not user.check_password(password):
        return jsonify({
            "message": "Invalid Employee ID or password"
        }), 401

    access_token = create_access_token(
        identity=str(user.id)
    )

    return jsonify({
        "message": "Login successful",
        "access_token": access_token,
        "user": user.to_dict()
    }), 200


# --------------------------------
# LOGGED-IN EMPLOYEE PROFILE API
# --------------------------------

@app.route("/api/auth/me", methods=["GET"])
@jwt_required()
def get_profile():

    user_id = int(get_jwt_identity())

    user = db.session.get(User, user_id)

    if not user:
        return jsonify({
            "message": "Employee not found"
        }), 404

    return jsonify({
        "user": user.to_dict()
    }), 200


# --------------------------------
# EMPLOYEE DAILY PROGRESS API
# --------------------------------

@app.route("/api/progress", methods=["POST"])
@jwt_required()
def create_progress():

    user_id = int(get_jwt_identity())

    user = db.session.get(User, user_id)

    if not user or user.role != "employee":
        return jsonify({
            "message": "Only employees can submit progress"
        }), 403

    data = request.get_json(silent=True) or {}

    project_name = str(
        data.get("project_name", "")
    ).strip()

    part_no = str(
        data.get("part_no", "")
    ).strip()

    progress = str(
        data.get("progress", "")
    ).strip().upper()

    file_path = str(
        data.get("file_path", "")
    ).strip()

    progress_type = str(
        data.get("progress_type", "")
    ).strip()

    # Validate numeric values and date
    try:
        completed_km = Decimal(
            str(data.get("completed_km", ""))
        )

        hours = Decimal(
            str(data.get("hours", ""))
        )

        polygon_count = int(
            data.get("polygon_count", "")
        )

        report_date = date.fromisoformat(
            str(data.get("report_date", ""))
        )

    except (InvalidOperation, ValueError, TypeError):
        return jsonify({
            "message": "Enter valid KM, hours, polygon count and date"
        }), 400

    # Required fields
    if not project_name or not part_no:
        return jsonify({
            "message": "Project Name and Part No are required"
        }), 400

    if not file_path:
        return jsonify({
            "message": "File Path is required"
        }), 400

    if not progress_type:
        return jsonify({
            "message": "Progress Type is required"
        }), 400

    # Length validation
    if len(project_name) > 150 or len(part_no) > 100:
        return jsonify({
            "message": "Project Name or Part No is too long"
        }), 400

    if len(file_path) > 500:
        return jsonify({
            "message": "File Path must not exceed 500 characters"
        }), 400

    # Numeric validation
    if not completed_km.is_finite() or not hours.is_finite():
        return jsonify({
            "message": "Invalid numeric values"
        }), 400

    if completed_km < 0 or hours <= 0:
        return jsonify({
            "message": "KM cannot be negative and hours must be positive"
        }), 400

    if polygon_count < 0:
        return jsonify({
            "message": "Polygon Count cannot be negative"
        }), 400

    if completed_km > Decimal("99999999.99") or hours > Decimal("999.99"):
        return jsonify({
            "message": "Numeric value is too large"
        }), 400

    # Progress status validation
    if progress not in ["COM", "IP"]:
        return jsonify({
            "message": "Progress must be COM or IP"
        }), 400

    # Progress type validation
    if progress_type not in ["Production", "QC", "QA"]:
        return jsonify({
            "message": "Progress Type must be Production, QC or QA"
        }), 400

    # Create progress entry
    entry = ProgressEntry(
        user_id=user.id,
        project_name=project_name,
        part_no=part_no,
        completed_km=completed_km,
        hours=hours,
        polygon_count=polygon_count,
        file_path=file_path,
        report_date=report_date,
        progress_type=progress_type,
        progress=progress
    )

    try:
        db.session.add(entry)
        db.session.commit()

        return jsonify({
            "message": "Daily progress saved successfully",
            "id": entry.id
        }), 201

    except Exception:
        db.session.rollback()
        app.logger.exception("Progress submission failed")

        return jsonify({
            "message": "Unable to save progress"
        }), 500


# --------------------------------
# VIEW LOGGED-IN EMPLOYEE PROGRESS
# --------------------------------

@app.route("/api/progress", methods=["GET"])
@jwt_required()
def get_progress():

    user_id = int(get_jwt_identity())

    user = db.session.get(User, user_id)

    if not user or user.role != "employee":
        return jsonify({
            "message": "Employee access only"
        }), 403

    entries = (
        ProgressEntry.query
        .filter_by(user_id=user_id)
        .order_by(
            ProgressEntry.report_date.desc(),
            ProgressEntry.id.desc()
        )
        .all()
    )

    return jsonify({
        "employee": user.to_dict(),

        "reports": [
            {
                "id": item.id,
                "project_name": item.project_name,
                "employee_name": user.name,
                "employee_id": user.employee_id,
                "part_no": item.part_no,
                "completed_km": float(item.completed_km),
                "hours": float(item.hours),

                # Additional progress fields
                "polygon_count": item.polygon_count,
                "file_path": item.file_path,
                "progress_type": item.progress_type,

                "report_date": item.report_date.isoformat(),
                "progress": item.progress
            }
            for item in entries
        ]
    }), 200


# --------------------------------
# CREATE DATABASE TABLES
# --------------------------------

with app.app_context():
    db.create_all()
    print("Database tables checked successfully!")
    
    
    
# --------------------------------
# EDIT EMPLOYEE PROGRESS
# --------------------------------

@app.route("/api/progress/<int:progress_id>", methods=["PUT"])
@jwt_required()
def update_progress(progress_id):

    user_id = int(get_jwt_identity())

    user = db.session.get(User, user_id)

    if not user or user.role != "employee":
        return jsonify({
            "message": "Employee access only"
        }), 403

    # Find only a record belonging to the logged-in employee
    entry = ProgressEntry.query.filter_by(
        id=progress_id,
        user_id=user_id
    ).first()

    if not entry:
        return jsonify({
            "message": "Progress record not found or access denied"
        }), 404

    data = request.get_json(silent=True) or {}

    project_name = str(data.get("project_name", "")).strip()
    part_no = str(data.get("part_no", "")).strip()
    file_path = str(data.get("file_path", "")).strip()
    progress = str(data.get("progress", "")).strip().upper()
    progress_type = str(data.get("progress_type", "")).strip()

    try:
        completed_km = Decimal(str(data.get("completed_km", "")))
        hours = Decimal(str(data.get("hours", "")))
        polygon_count = int(data.get("polygon_count", ""))

        report_date = date.fromisoformat(
            str(data.get("report_date", ""))
        )

    except (InvalidOperation, ValueError, TypeError):
        return jsonify({
            "message": "Enter valid KM, hours, polygon count and date"
        }), 400

    if not project_name or not part_no or not file_path:
        return jsonify({
            "message": "Project Name, Part No and File Path are required"
        }), 400

    if len(project_name) > 150 or len(part_no) > 100 or len(file_path) > 500:
        return jsonify({
            "message": "One or more text fields are too long"
        }), 400

    if not completed_km.is_finite() or not hours.is_finite():
        return jsonify({
            "message": "Invalid numeric values"
        }), 400

    if completed_km < 0 or hours <= 0 or polygon_count < 0:
        return jsonify({
            "message": "KM and polygon count cannot be negative; hours must be positive"
        }), 400

    if completed_km > Decimal("99999999.99") or hours > Decimal("999.99"):
        return jsonify({
            "message": "Numeric value is too large"
        }), 400

    if progress not in ["COM", "IP"]:
        return jsonify({
            "message": "Progress must be COM or IP"
        }), 400

    if progress_type not in ["Production", "QC", "QA"]:
        return jsonify({
            "message": "Progress Type must be Production, QC or QA"
        }), 400

    # Update only this employee's record
    entry.project_name = project_name
    entry.part_no = part_no
    entry.completed_km = completed_km
    entry.hours = hours
    entry.polygon_count = polygon_count
    entry.file_path = file_path
    entry.report_date = report_date
    entry.progress_type = progress_type
    entry.progress = progress

    try:
        db.session.commit()

        return jsonify({
            "message": "Progress updated successfully"
        }), 200

    except Exception:
        db.session.rollback()
        app.logger.exception("Progress update failed")

        return jsonify({
            "message": "Unable to update progress"
        }), 500


# --------------------------------
# DELETE EMPLOYEE PROGRESS
# --------------------------------

@app.route("/api/progress/<int:progress_id>", methods=["DELETE"])
@jwt_required()
def delete_progress(progress_id):

    user_id = int(get_jwt_identity())

    user = db.session.get(User, user_id)

    if not user or user.role != "employee":
        return jsonify({
            "message": "Employee access only"
        }), 403

    # Find only a record belonging to the logged-in employee
    entry = ProgressEntry.query.filter_by(
        id=progress_id,
        user_id=user_id
    ).first()

    if not entry:
        return jsonify({
            "message": "Progress record not found or access denied"
        }), 404

    try:
        db.session.delete(entry)
        db.session.commit()

        return jsonify({
            "message": "Progress deleted successfully"
        }), 200

    except Exception:
        db.session.rollback()
        app.logger.exception("Progress deletion failed")

        return jsonify({
            "message": "Unable to delete progress"
        }), 500


# --------------------------------
# TEAM LEADER DASHBOARD API
# --------------------------------

@app.route("/api/team-leader/dashboard", methods=["GET"])
@jwt_required()
def team_leader_dashboard():

    user_id = int(get_jwt_identity())

    team_leader = db.session.get(User, user_id)

    if not team_leader or team_leader.role != "team_leader":
        return jsonify({
            "message": "Team Leader access only"
        }), 403

    try:
        # Get all employee accounts
        employees = (
            User.query
            .filter_by(role="employee")
            .order_by(User.name.asc())
            .all()
        )

        # Get all employee progress records with employee details
        results = (
            db.session.query(ProgressEntry, User)
            .join(User, ProgressEntry.user_id == User.id)
            .filter(User.role == "employee")
            .order_by(
                ProgressEntry.report_date.desc(),
                ProgressEntry.id.desc()
            )
            .all()
        )

        reports = []

        for item, employee in results:
            reports.append({
                "id": item.id,
                "employee_name": employee.name,
                "employee_id": employee.employee_id,
                "project_name": item.project_name,
                "part_no": item.part_no,
                "completed_km": float(item.completed_km),
                "hours": float(item.hours),
                "polygon_count": item.polygon_count,
                "file_path": item.file_path,
                "report_date": item.report_date.isoformat(),
                "progress_type": item.progress_type,
                "progress": item.progress
            })

        return jsonify({
            "message": "Team dashboard data loaded successfully",

            "team_leader": team_leader.to_dict(),

            "employees": [
                employee.to_dict()
                for employee in employees
            ],

            "reports": reports

        }), 200

    except Exception:
        db.session.rollback()
        app.logger.exception("Team Leader dashboard error")

        return jsonify({
            "message": "Unable to load Team Leader dashboard"
        }), 500





# --------------------------------
# TEAM LEADER SEND FILE TO EMPLOYEE
# --------------------------------

@app.route("/api/team-leader/send-file", methods=["POST"])
@jwt_required()
def send_file_to_employee():
    sender_id = int(get_jwt_identity())
    sender = db.session.get(User, sender_id)

    if not sender or sender.role != "team_leader":
        return jsonify({"message": "Team Leader access only"}), 403

    data = request.get_json(silent=True) or {}

    try:
        progress_id = int(data.get("progress_id"))
        recipient_id = int(data.get("recipient_id"))
    except (TypeError, ValueError):
        return jsonify({"message": "Select a valid report and employee"}), 400

    report = db.session.get(ProgressEntry, progress_id)
    recipient = db.session.get(User, recipient_id)

    if not report:
        return jsonify({"message": "Progress report not found"}), 404

    if not recipient or recipient.role != "employee":
        return jsonify({"message": "Selected employee was not found"}), 404

    if not report.file_path or not report.file_path.strip():
        return jsonify({"message": "This report does not contain a file path"}), 400

    shared_file = FileShare(
        progress_entry_id=report.id,
        sender_id=sender.id,
        recipient_id=recipient.id,
        file_path=report.file_path,
        project_name=report.project_name,
        part_no=report.part_no
    )

    try:
        db.session.add(shared_file)
        db.session.commit()
        return jsonify({
            "message": f"File reference sent to {recipient.name} successfully",
            "share_id": shared_file.id
        }), 201
    except Exception:
        db.session.rollback()
        app.logger.exception("Sending file reference failed")
        return jsonify({"message": "Unable to send file reference"}), 500


# --------------------------------
# EMPLOYEE RECEIVED FILE REFERENCES
# --------------------------------

@app.route("/api/employee/received-files", methods=["GET"])
@jwt_required()
def get_received_files():
    employee_id = int(get_jwt_identity())
    employee = db.session.get(User, employee_id)

    if not employee or employee.role != "employee":
        return jsonify({"message": "Employee access only"}), 403

    received = (
        FileShare.query
        .filter_by(recipient_id=employee.id)
        .order_by(FileShare.sent_at.desc(), FileShare.id.desc())
        .all()
    )

    return jsonify({
        "received_files": [
            {
                "id": item.id,
                "project_name": item.project_name,
                "part_no": item.part_no,
                "file_path": item.file_path,
                "sender_name": item.sender.name if item.sender else "Team Leader",
                "sent_at": item.sent_at.isoformat(timespec="seconds")
            }
            for item in received
        ]
    }), 200


# --------------------------------
# TEAM LEADER AI CHAT API
# --------------------------------

@app.route("/api/team-leader/ai-chat", methods=["POST"])
@jwt_required()
def team_leader_ai_chat():
    """Answer natural-language questions using the authenticated team's reports."""
    user_id = int(get_jwt_identity())
    team_leader = db.session.get(User, user_id)

    if not team_leader or team_leader.role != "team_leader":
        return jsonify({"message": "Team Leader access only"}), 403

    data = request.get_json(silent=True) or {}
    question = str(data.get("question", "")).strip()

    if not question:
        return jsonify({"message": "Please enter a question."}), 400
    if len(question) > 2000:
        return jsonify({"message": "Question must be 2000 characters or fewer."}), 400

    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        return jsonify({
            "message": "AI service is not configured. Add OPENAI_API_KEY to the backend environment variables."
        }), 503

    try:
        # Only employee progress fields needed for analysis are sent to the AI.
        # File paths and other unrelated fields are deliberately excluded.
        employees = (
            User.query
            .filter_by(role="employee")
            .order_by(User.name.asc())
            .all()
        )

        total_report_count = (
            db.session.query(ProgressEntry)
            .join(User, ProgressEntry.user_id == User.id)
            .filter(User.role == "employee")
            .count()
        )

        rows = (
            db.session.query(ProgressEntry, User)
            .join(User, ProgressEntry.user_id == User.id)
            .filter(User.role == "employee")
            .order_by(ProgressEntry.report_date.desc(), ProgressEntry.id.desc())
            .limit(3000)
            .all()
        )

        report_data = []
        for entry, employee in rows:
            report_data.append({
                "employee_name": employee.name,
                "employee_id": employee.employee_id,
                "project_name": entry.project_name,
                "part_no": entry.part_no,
                "completed_km": float(entry.completed_km or 0),
                "hours": float(entry.hours or 0),
                "polygon_count": int(entry.polygon_count or 0),
                "report_date": entry.report_date.isoformat() if entry.report_date else None,
                "progress_type": entry.progress_type,
                "status": entry.progress,
            })

        context = {
            "today": date.today().isoformat(),
            "registered_employees": [
                {"name": employee.name, "employee_id": employee.employee_id}
                for employee in employees
            ],
            "total_report_count_in_database": total_report_count,
            "reports_included": len(report_data),
            "report_data_truncated": total_report_count > len(report_data),
            "reports": report_data,
        }

        client = OpenAI(api_key=api_key)
        response = client.responses.create(
            model=os.getenv("OPENAI_MODEL", "gpt-5.5"),
            instructions=(
                "You are the Employee Daily Progress Assistant for a Team Leader. "
                "Answer the user's question using only the supplied employee and progress data. "
                "Support natural-language questions about employees, projects, dates, KM, hours, "
                "polygon counts, Production, QC, QA, COM and IP statuses. Calculate totals and "
                "comparisons carefully from the records. Use the supplied today date to interpret "
                "today, yesterday, this week and this month. For questions about employees who did not submit reports, compare the registered_employees list "
                "with employees in the records matching the question's date, project or category filters; "
                "if no such filters are specified, compare against all supplied reports. State clearly "
                "when the data does not contain enough information. Never invent names, values, "
                "dates or conclusions. If report_data_truncated is true, disclose that only the "
                "most recent 3000 records were supplied and qualify any answer that may be affected. "
                "Use a clear, concise format with headings or bullet points when useful."
            ),
            input=(
                "TEAM PROGRESS DATA (JSON):\n"
                + json.dumps(context, ensure_ascii=False)
                + "\n\nTEAM LEADER QUESTION:\n"
                + question
            ),
            max_output_tokens=1200,
        )

        answer = (response.output_text or "").strip()
        if not answer:
            answer = "I could not generate an answer from the available report data. Please try rephrasing your question."

        return jsonify({"answer": answer}), 200

    except Exception:
        db.session.rollback()
        app.logger.exception("Team Leader AI chat failed")
        return jsonify({
            "message": "The AI assistant could not process your question. Please try again later."
        }), 500


# --------------------------------
# RUN FLASK APPLICATION
# --------------------------------

if __name__ == "__main__":
    app.run(debug=True)
