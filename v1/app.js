/* AttendEase — Interactive Prototype Logic (v1.0 Initial)
 * CSC-301 Introduction to Human Computer Interaction — CCP
 * Pure front-end prototype using localStorage for persistence (no backend required).
 */

const STORAGE_KEY = "attendease_ccp_v1_state";
const RECORDER_KEY = "attendease_ccp_v1_tests";

const TEST_TASKS = [
  { id: "T1", role: "teacher", label: "Mark today's attendance (2026-12-26) for CSC-301, mark Ali Hassan Absent, and save." },
  { id: "T2", role: "student", label: "As Student, find your lowest-attendance course (<75%) and submit a correction request for CSC-301 (2026-12-23)." },
  { id: "T3", role: "teacher", label: "Find all students below 75% in CSC-301 using Search & Filter." },
  { id: "T4", role: "teacher", label: "Generate & export a CSV attendance report for CSC-301." },
  { id: "T5", role: "admin",   label: "As Admin, review and approve/reject the escalated correction request (REQ-2038) and verify the Audit Log." }
];

let state = loadState();
let currentRole = "student";
let currentPage = "dashboard";
let draftAttendance = {}; // { "CSC-301__2026-12-26": { studentId: status } }
let activeSessionCourse = "CSC-301";
let activeSessionDate = "2026-12-26";
let advFiltersOpen = false;
let recordFilters = { course: "ALL", search: "", status: "ALL", atRiskOnly: false, dateFrom: "", dateTo: "" };
let recorderState = loadRecorder();
let timerInterval = null;

function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return deepClone(SEED_DATA);
}
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}
function resetDemoData() {
  if (!confirm("Reset all prototype attendance records, requests, and audit logs to initial demo data?")) return;
  state = deepClone(SEED_DATA);
  draftAttendance = {};
  saveState();
  showToast("Demo data restored to initial state.", "success");
  render();
}

function loadRecorder() {
  try {
    const raw = localStorage.getItem(RECORDER_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    participant: "P1",
    expertise: "Moderate",
    activeTask: null,
    startedAt: null,
    results: TEST_TASKS.map(t => ({ id: t.id, seconds: 0, errors: 0, status: "Not Run", note: "" })),
    sus: 0
  };
}
function saveRecorder() {
  try { localStorage.setItem(RECORDER_KEY, JSON.stringify(recorderState)); } catch (e) {}
}

/* ---------- Computation Helpers ---------- */
function getCourseByCode(code) {
  return state.courses.find(c => c.code === code);
}
function getStudentById(id) {
  return state.students.find(s => s.id === id);
}
function getCourseSessions(code) {
  return state.sessions.filter(s => s.courseCode === code).sort((a, b) => a.date.localeCompare(b.date));
}
function computeStudentCourseStats(studentId, courseCode) {
  const sessions = getCourseSessions(courseCode);
  let present = 0, late = 0, absent = 0;
  sessions.forEach(ses => {
    const st = ses.records[studentId];
    if (st === "Present") present++;
    else if (st === "Late") late++;
    else if (st === "Absent") absent++;
  });
  const total = sessions.length;
  // Policy: Late counts as 0.75? Or standard present-weighted (Late = attended with warning). Clear rule: Present + Late = attended.
  const attended = present + late;
  const pct = total ? Math.round((attended / total) * 1000) / 10 : 100;
  return { total, present, late, absent, attended, pct, atRisk: pct < state.meta.minAttendanceThreshold };
}
function computeOverallStudentStats(studentId) {
  let total = 0, present = 0, late = 0, absent = 0;
  state.courses.forEach(c => {
    const st = computeStudentCourseStats(studentId, c.code);
    total += st.total; present += st.present; late += st.late; absent += st.absent;
  });
  const pct = total ? Math.round(((present + late) / total) * 1000) / 10 : 100;
  return { total, present, late, absent, pct };
}
function computeCourseAverage(courseCode) {
  let sum = 0;
  let atRiskCount = 0;
  state.students.forEach(st => {
    const s = computeStudentCourseStats(st.id, courseCode);
    sum += s.pct;
    if (s.atRisk) atRiskCount++;
  });
  const avg = state.students.length ? Math.round((sum / state.students.length) * 10) / 10 : 0;
  return { avg, atRiskCount };
}
function countPendingForRole(role) {
  if (role === "teacher") return state.correctionRequests.filter(r => r.status === "Pending" && ["CSC-301", "CSC-214"].includes(r.courseCode)).length;
  if (role === "admin") return state.correctionRequests.filter(r => r.status === "Escalated").length;
  if (role === "student") return state.correctionRequests.filter(r => r.studentId === state.users.student.id && r.status === "Pending").length;
  return 0;
}
function addAudit(action, target, details) {
  const u = state.users[currentRole];
  const now = new Date();
  const stamp = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")} ${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
  state.auditLogs.unshift({
    id: `LOG-${902 + state.auditLogs.length}`,
    timestamp: stamp,
    actor: `${u.name} (${u.roleLabel})`,
    action,
    target,
    details
  });
  saveState();
}

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}

function statusBadge(status) {
  const map = {
    Present: '<span class="badge badge-present">● Present</span>',
    Absent: '<span class="badge badge-absent">✕ Absent</span>',
    Late: '<span class="badge badge-late">◷ Late</span>',
    Pending: '<span class="badge badge-pending">◷ Pending</span>',
    Approved: '<span class="badge badge-approved">✓ Approved</span>',
    Rejected: '<span class="badge badge-rejected">✕ Rejected</span>',
    Escalated: '<span class="badge badge-escalated">↑ Escalated</span>'
  };
  return map[status] || `<span class="badge badge-neutral">${escapeHtml(status)}</span>`;
}

/* ---------- Navigation Config ---------- */
const NAV_CONFIG = {
  student: [
    { id: "dashboard", label: "Dashboard", icon: "⌂" },
    { id: "history", label: "My Attendance History", icon: "☰" },
    { id: "requests", label: "Correction Requests", icon: "✉", badge: true },
    { id: "help", label: "Policy & Help", icon: "?" }
  ],
  teacher: [
    { id: "dashboard", label: "Dashboard", icon: "⌂" },
    { id: "mark", label: "Mark Attendance", icon: "✓" },
    { id: "records", label: "Search & Filter", icon: "⌕" },
    { id: "requests", label: "Review Requests", icon: "✉", badge: true },
    { id: "reports", label: "Reports & Export", icon: "▤" }
  ],
  admin: [
    { id: "dashboard", label: "Overview", icon: "⌂" },
    { id: "requests", label: "All Correction Requests", icon: "✉", badge: true },
    { id: "records", label: "Institution Records", icon: "⌕" },
    { id: "reports", label: "Reports & Export", icon: "▤" },
    { id: "audit", label: "Audit Trail Log", icon: "⛨" },
    { id: "settings", label: "Policies & Access", icon: "⚙" }
  ]
};

const PAGE_TITLES = {
  student: {
    dashboard: ["Student Dashboard", "Your private attendance overview — Fall 2026"],
    history: ["My Attendance History", "View session-by-session status across enrolled courses"],
    requests: ["Attendance Correction Requests", "Submit and track correction requests for marked sessions"],
    help: ["Attendance Policy & Quick Guide", "Eligibility threshold, edit locks, and privacy guarantees"]
  },
  teacher: {
    dashboard: ["Teacher Dashboard", "Assigned courses: CSC-301 & CSC-214"],
    mark: ["Mark & Update Attendance", "Record today's lecture or update unlocked sessions (<48h)"],
    records: ["Search & Filter Records", "Locate students, filter by status, and identify <75% risk"],
    requests: ["Review Correction Requests", "Approve, reject, or escalate student attendance disputes"],
    reports: ["Attendance Reports & Export", "Generate summaries and download CSV reports"]
  },
  admin: {
    dashboard: ["Administrator Overview", "Department-wide attendance health & compliance monitor"],
    requests: ["Manage Correction Requests", "Review escalated overrides and monitor all department requests"],
    records: ["Institution Attendance Records", "Search & filter across all courses and students"],
    reports: ["Department Reports & Export", "Aggregate reporting with optional privacy masking"],
    audit: ["Audit Trail Log", "Immutable record of attendance edits, overrides, and approvals"],
    settings: ["Policies & Access Control", "Configure eligibility threshold, lock window, and role permissions"]
  }
};

/* ---------- Core Rendering ---------- */
function switchRole(role) {
  currentRole = role;
  currentPage = "dashboard";
  document.querySelectorAll(".role-btn").forEach(b => b.classList.toggle("active", b.dataset.role === role));
  closeSidebar();
  render();
}
function navigate(page) {
  currentPage = page;
  closeSidebar();
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}
function toggleSidebar() {
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("sidebarOverlay").classList.toggle("open");
}
function closeSidebar() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarOverlay").classList.remove("open");
}

function render() {
  const user = state.users[currentRole];
  const pendingCount = countPendingForRole(currentRole);

  // Sidebar nav
  const navEl = document.getElementById("navList");
  navEl.innerHTML = NAV_CONFIG[currentRole].map(item => `
    <li class="nav-item">
      <button type="button" class="${currentPage === item.id ? "active" : ""}" onclick="navigate('${item.id}')">
        <span class="nav-icon" aria-hidden="true">${item.icon}</span>
        <span>${item.label}</span>
        ${item.badge && pendingCount > 0 ? `<span class="nav-badge">${pendingCount}</span>` : ""}
      </button>
    </li>
  `).join("");

  // Sidebar user card
  document.getElementById("sidebarUser").innerHTML = `
    <div class="avatar" aria-hidden="true">${user.initials}</div>
    <div class="user-meta">
      <strong>${escapeHtml(user.name)}</strong>
      <span>${escapeHtml(user.roleLabel)} • ${escapeHtml(user.id)}</span>
    </div>
  `;

  // Header
  const [title, sub] = (PAGE_TITLES[currentRole][currentPage] || ["Attendance Portal", ""]);
  document.getElementById("pageTitle").textContent = title;
  document.getElementById("pageSubtitle").textContent = sub;
  const privPill = document.getElementById("privacyPill");
  privPill.textContent = currentRole === "student"
    ? "🔒 Private View: Only Your Records"
    : currentRole === "teacher"
      ? "⛨ Scoped: Assigned Courses"
      : "⛨ Admin Audit Active";

  // Content route
  const c = document.getElementById("mainContent");
  if (currentRole === "student") {
    if (currentPage === "dashboard") c.innerHTML = renderStudentDashboard();
    else if (currentPage === "history") c.innerHTML = renderStudentHistory();
    else if (currentPage === "requests") c.innerHTML = renderStudentRequests();
    else if (currentPage === "help") c.innerHTML = renderHelpPage();
  } else if (currentRole === "teacher") {
    if (currentPage === "dashboard") c.innerHTML = renderTeacherDashboard();
    else if (currentPage === "mark") c.innerHTML = renderMarkAttendance();
    else if (currentPage === "records") c.innerHTML = renderRecordsPage(true);
    else if (currentPage === "requests") c.innerHTML = renderReviewRequests("teacher");
    else if (currentPage === "reports") c.innerHTML = renderReportsPage("teacher");
  } else if (currentRole === "admin") {
    if (currentPage === "dashboard") c.innerHTML = renderAdminDashboard();
    else if (currentPage === "requests") c.innerHTML = renderReviewRequests("admin");
    else if (currentPage === "records") c.innerHTML = renderRecordsPage(false);
    else if (currentPage === "reports") c.innerHTML = renderReportsPage("admin");
    else if (currentPage === "audit") c.innerHTML = renderAuditPage();
    else if (currentPage === "settings") c.innerHTML = renderSettingsPage();
  }

  renderRecorder();
}

/* ---------- STUDENT VIEWS ---------- */
function renderStudentDashboard() {
  const sid = state.users.student.id;
  const overall = computeOverallStudentStats(sid);
  const courseStats = state.courses.map(c => ({ course: c, ...computeStudentCourseStats(sid, c.code) }));
  const atRiskCourses = courseStats.filter(cs => cs.atRisk);
  const myPending = state.correctionRequests.filter(r => r.studentId === sid && r.status === "Pending").length;

  return `
    ${atRiskCourses.length > 0 ? `
      <div class="banner banner-danger" role="alert">
        <div><strong>⚠ Low Attendance Warning:</strong> You are below the ${state.meta.minAttendanceThreshold}% eligibility threshold in
        <strong>${atRiskCourses.map(a => `${a.course.code} (${a.pct}%)`).join(", ")}</strong>.
        Please attend upcoming classes or submit a correction request if a session was marked incorrectly.</div>
      </div>
    ` : ""}

    <div class="kpi-grid">
      <div class="kpi-card ${overall.pct < 75 ? "alert" : "good"}">
        <div class="kpi-label">Overall Attendance</div>
        <div class="kpi-value tabular">${overall.pct}%</div>
        <div class="kpi-foot">${overall.present + overall.late} of ${overall.total} classes attended</div>
      </div>
      <div class="kpi-card info">
        <div class="kpi-label">Enrolled Courses</div>
        <div class="kpi-value tabular">${state.courses.length}</div>
        <div class="kpi-foot">Fall 2026 • Section A</div>
      </div>
      <div class="kpi-card ${atRiskCourses.length ? "alert" : "good"}">
        <div class="kpi-label">Courses Below ${state.meta.minAttendanceThreshold}%</div>
        <div class="kpi-value tabular">${atRiskCourses.length}</div>
        <div class="kpi-foot">${atRiskCourses.length ? "Action needed before finals" : "All courses eligible"}</div>
      </div>
      <div class="kpi-card warn">
        <div class="kpi-label">Pending Requests</div>
        <div class="kpi-value tabular">${myPending}</div>
        <div class="kpi-foot">Awaiting teacher review</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card mb-0">
        <div class="card-header">
          <div>
            <h2 class="card-title">Course-wise Attendance Status</h2>
            <p class="card-desc">Minimum ${state.meta.minAttendanceThreshold}% required for final examination eligibility.</p>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="navigate('history')">View Details</button>
        </div>
        <div class="card-body">
          ${courseStats.map(cs => {
            const cls = cs.pct < 75 ? "risk" : cs.pct < 82 ? "warn" : "good";
            return `
              <div class="course-bar-row">
                <div class="course-bar-name">
                  <strong>${cs.course.code}</strong>
                  <div class="text-subtle" style="font-size:11.5px">${escapeHtml(cs.course.name)}</div>
                </div>
                <div>
                  <div class="progress-track" role="progressbar" aria-valuenow="${cs.pct}" aria-valuemin="0" aria-valuemax="100">
                    <div class="progress-fill ${cls}" style="width:${cs.pct}%"></div>
                  </div>
                  <div class="text-subtle" style="font-size:11px;margin-top:3px">
                    P: ${cs.present} • L: ${cs.late} • A: ${cs.absent} (${cs.total} classes)
                  </div>
                </div>
                <div class="text-right tabular">
                  <strong class="${cs.atRisk ? "text-danger" : ""}">${cs.pct}%</strong>
                  <div style="font-size:10.5px">${cs.atRisk ? '<span class="text-danger">At Risk</span>' : '<span class="text-success">Eligible</span>'}</div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <div class="card mb-0">
        <div class="card-header">
          <h2 class="card-title">Attendance % Comparison</h2>
        </div>
        <div class="card-body">
          <div class="bar-chart">
            ${courseStats.map(cs => {
              const color = cs.pct < 75 ? "#b91c1c" : cs.pct < 82 ? "#b45309" : "#0f766e";
              return `
                <div class="bar-col">
                  <div class="bar-val tabular">${cs.pct}%</div>
                  <div class="bar-rect" style="height:${Math.max(cs.pct, 8)}%;background:${color}"></div>
                  <div class="bar-lbl">${cs.course.code}</div>
                </div>
              `;
            }).join("")}
          </div>
          <p class="form-hint mt-3">Note: Privacy rule enforces read-only access to your own records only. Direct edits are disabled; use <strong>Correction Requests</strong> for discrepancies.</p>
          <button class="btn btn-primary btn-sm mt-2" onclick="navigate('requests')">Submit Correction Request</button>
        </div>
      </div>
    </div>
  `;
}

function renderStudentHistory() {
  const sid = state.users.student.id;
  const selCourse = recordFilters.studentCourse || "ALL";
  const rows = [];
  state.sessions.forEach(ses => {
    if (selCourse !== "ALL" && ses.courseCode !== selCourse) return;
    if (ses.records[sid]) {
      rows.push({
        date: ses.date,
        courseCode: ses.courseCode,
        topic: ses.topic,
        status: ses.records[sid],
        markedBy: ses.markedBy
      });
    }
  });
  rows.sort((a, b) => b.date.localeCompare(a.date));

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Session-by-Session History (${escapeHtml(state.users.student.id)})</h2>
          <p class="card-desc">Read-only verified record. Showing ${rows.length} sessions.</p>
        </div>
        <div class="flex gap-2 items-center">
          <select class="form-control" style="width:auto" aria-label="Filter by course" onchange="recordFilters.studentCourse=this.value; render();">
            <option value="ALL" ${selCourse==="ALL"?"selected":""}>All Courses</option>
            ${state.courses.map(c => `<option value="${c.code}" ${selCourse===c.code?"selected":""}>${c.code} — ${escapeHtml(c.name.slice(0,22))}...</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Date</th><th>Course</th><th>Lecture Topic</th><th>Status</th><th>Marked By</th></tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr class="${r.status === "Absent" ? "row-risk" : ""}">
                <td class="tabular">${r.date}</td>
                <td><strong>${r.courseCode}</strong></td>
                <td>${escapeHtml(r.topic)}</td>
                <td><span class="status-dot ${r.status==="Present"?"dot-p":r.status==="Absent"?"dot-a":"dot-l"}"></span>${r.status}</td>
                <td class="text-muted">${escapeHtml(r.markedBy)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
    <p class="form-hint">Spot an error? Go to <strong>Correction Requests</strong> in the left menu to submit a dispute with supporting proof.</p>
  `;
}

function renderStudentRequests() {
  const sid = state.users.student.id;
  const mine = state.correctionRequests.filter(r => r.studentId === sid);

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Submit Attendance Correction Request</h2>
          <p class="card-desc">Enter the course code, session date, and reason. Teachers review within 2 working days.</p>
        </div>
      </div>
      <div class="card-body">
        <form id="studentReqForm" onsubmit="submitCorrectionRequest(event)">
          <div class="form-grid">
            <div class="form-group">
              <label for="reqCourse">Course Code *</label>
              <input id="reqCourse" class="form-control" placeholder="e.g., CSC-301" required>
              <span class="form-hint">Enter the exact course code (CSC-301, CSC-214, CSC-308, CSC-312).</span>
            </div>
            <div class="form-group">
              <label for="reqDate">Session Date *</label>
              <input id="reqDate" type="date" class="form-control" required>
            </div>
            <div class="form-group">
              <label for="reqTarget">Requested Status *</label>
              <select id="reqTarget" class="form-control">
                <option value="Present">Present</option>
                <option value="Late">Late</option>
              </select>
            </div>
            <div class="form-group">
              <label for="reqProof">Supporting Proof (File Name)</label>
              <input id="reqProof" class="form-control" placeholder="e.g., medical_slip.pdf (optional)">
            </div>
            <div class="form-group full">
              <label for="reqReason">Reason for Correction *</label>
              <textarea id="reqReason" class="form-control" placeholder="Explain briefly why this session should be reviewed..." required></textarea>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Submit Correction Request</button>
        </form>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">My Request History (${mine.length})</h2>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>ID</th><th>Course & Date</th><th>Change</th><th>Reason</th><th>Status</th><th>Reviewer Note</th></tr>
          </thead>
          <tbody>
            ${mine.length === 0 ? `<tr><td colspan="6" class="empty-state"><strong>No requests yet</strong>Use the form above to submit one.</td></tr>` :
              mine.map(r => `
                <tr>
                  <td class="tabular"><strong>${r.id}</strong></td>
                  <td><strong>${r.courseCode}</strong><div class="text-subtle tabular" style="font-size:11.5px">${r.date}</div></td>
                  <td>${r.currentStatus} → <strong>${r.requestedStatus}</strong></td>
                  <td style="max-width:240px">${escapeHtml(r.reason)}${r.evidence ? `<div class="form-hint">📎 ${escapeHtml(r.evidence)}</div>`:""}</td>
                  <td>${statusBadge(r.status)}</td>
                  <td class="text-muted" style="max-width:190px">${escapeHtml(r.reviewerNote || "—")}</td>
                </tr>
              `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function submitCorrectionRequest(e) {
  e.preventDefault();
  const code = document.getElementById("reqCourse").value.trim().toUpperCase();
  const date = document.getElementById("reqDate").value;
  const target = document.getElementById("reqTarget").value;
  const proof = document.getElementById("reqProof").value.trim();
  const reason = document.getElementById("reqReason").value.trim();

  if (!getCourseByCode(code)) {
    showToast(`Unknown course code "${code}". Valid: CSC-301, CSC-214, CSC-308, CSC-312.`, "error");
    return;
  }
  const ses = state.sessions.find(s => s.courseCode === code && s.date === date);
  const currentSt = ses ? (ses.records[state.users.student.id] || "Absent") : "Unknown";
  if (!ses) {
    showToast(`No recorded lecture found for ${code} on ${date}. Check your Attendance History.`, "error");
    return;
  }
  if (currentSt === target) {
    showToast(`You are already marked ${target} for ${code} on ${date}.`, "warn");
    return;
  }

  const newReq = {
    id: `REQ-${2044 + state.correctionRequests.length}`,
    studentId: state.users.student.id,
    studentName: state.users.student.name,
    courseCode: code,
    date,
    currentStatus: currentSt,
    requestedStatus: target,
    reason,
    evidence: proof,
    submittedAt: `${state.meta.today} 18:00`,
    status: ses.locked ? "Escalated" : "Pending",
    escalated: ses.locked,
    reviewerNote: ses.locked ? "Auto-escalated: session is older than 48h edit lock." : "",
    reviewedBy: ""
  };
  state.correctionRequests.unshift(newReq);
  addAudit("SUBMITTED_REQUEST", `${newReq.id} • ${code} (${date})`, `Student requested ${currentSt} → ${target}.`);
  saveState();
  showToast(ses.locked ? "Request submitted & auto-escalated to Admin (locked session)." : "Correction request submitted for teacher review.", "success");
  render();
}

/* ---------- TEACHER VIEWS ---------- */
function renderTeacherDashboard() {
  const myCourses = ["CSC-301", "CSC-214"];
  const pending = countPendingForRole("teacher");
  const c1 = computeCourseAverage("CSC-301");
  const c2 = computeCourseAverage("CSC-214");
  const totalRisk = c1.atRiskCount + c2.atRiskCount;

  return `
    <div class="kpi-grid">
      <div class="kpi-card info">
        <div class="kpi-label">Assigned Courses</div>
        <div class="kpi-value tabular">2</div>
        <div class="kpi-foot">CSC-301 (A) • CSC-214 (B)</div>
      </div>
      <div class="kpi-card good">
        <div class="kpi-label">CSC-301 Avg Attendance</div>
        <div class="kpi-value tabular">${c1.avg}%</div>
        <div class="kpi-foot">${state.students.length} enrolled students</div>
      </div>
      <div class="kpi-card alert">
        <div class="kpi-label">At-Risk Students (&lt;75%)</div>
        <div class="kpi-value tabular">${totalRisk}</div>
        <div class="kpi-foot">Across both courses (student-course pairs)</div>
      </div>
      <div class="kpi-card warn">
        <div class="kpi-label">Pending Requests</div>
        <div class="kpi-value tabular">${pending}</div>
        <div class="kpi-foot">Awaiting your decision</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card mb-0">
        <div class="card-header">
          <h2 class="card-title">My Courses — Quick Actions</h2>
        </div>
        <div class="card-body">
          ${myCourses.map(code => {
            const c = getCourseByCode(code);
            const avg = computeCourseAverage(code);
            const sessions = getCourseSessions(code);
            return `
              <div style="border:1px solid var(--border);border-radius:8px;padding:14px;margin-bottom:12px;">
                <div class="flex justify-between items-center" style="flex-wrap:wrap;gap:8px;">
                  <div>
                    <strong>${c.code} — ${escapeHtml(c.name)}</strong>
                    <div class="text-subtle" style="font-size:12px">${c.schedule} • Room ${c.room} • ${sessions.length} lectures logged</div>
                  </div>
                  <div class="flex gap-2">
                    <button class="btn btn-primary btn-sm" onclick="activeSessionCourse='${c.code}';activeSessionDate='${state.meta.today}';navigate('mark')">Mark Today</button>
                    <button class="btn btn-secondary btn-sm" onclick="recordFilters.course='${c.code}';navigate('records')">View Roster</button>
                  </div>
                </div>
                <div class="mt-2" style="font-size:12px;">
                  Average: <strong>${avg.avg}%</strong> &nbsp;|&nbsp;
                  <span class="${avg.atRiskCount>0?"text-danger":"text-success"}">${avg.atRiskCount} students below 75%</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <div class="card mb-0">
        <div class="card-header">
          <h2 class="card-title">Recent Pending Requests</h2>
          <button class="btn btn-ghost btn-sm" onclick="navigate('requests')">See All →</button>
        </div>
        <div class="card-body">
          ${state.correctionRequests.filter(r => r.status === "Pending" && myCourses.includes(r.courseCode)).slice(0,3).map(r => `
            <div style="border-bottom:1px solid var(--border);padding:10px 0;">
              <div class="flex justify-between items-center">
                <strong>${escapeHtml(r.studentName)} (${r.courseCode})</strong>
                ${statusBadge(r.status)}
              </div>
              <div class="text-subtle" style="font-size:11.5px">${r.date}: ${r.currentStatus} → ${r.requestedStatus}</div>
              <div class="mt-2 flex gap-2">
                <button class="btn btn-success btn-sm" onclick="openDecisionModal('${r.id}','Approved')">Approve</button>
                <button class="btn btn-secondary btn-sm" onclick="openDecisionModal('${r.id}','Rejected')">Reject</button>
              </div>
            </div>
          `).join("") || '<div class="empty-state"><strong>All caught up!</strong>No pending requests.</div>'}
        </div>
      </div>
    </div>
  `;
}

function getOrInitDraft(courseCode, date) {
  const key = `${courseCode}__${date}`;
  const existing = state.sessions.find(s => s.courseCode === courseCode && s.date === date);
  if (!draftAttendance[key]) {
    const map = {};
    state.students.forEach(st => {
      map[st.id] = existing ? (existing.records[st.id] || "Present") : "Present";
    });
    draftAttendance[key] = map;
  }
  return { key, existing, draft: draftAttendance[key] };
}

function renderMarkAttendance() {
  const { key, existing, draft } = getOrInitDraft(activeSessionCourse, activeSessionDate);
  const locked = existing && existing.locked;
  const course = getCourseByCode(activeSessionCourse);

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Attendance Sheet — ${activeSessionCourse}</h2>
          <p class="card-desc">${escapeHtml(course ? course.name : "")} • Sessions older than ${state.meta.editLockHours}h are locked to prevent unauthorized edits.</p>
        </div>
        ${locked ? '<span class="badge badge-locked">🔒 Locked Session</span>' : existing ? '<span class="badge badge-warn">✎ Existing Draft (Editable)</span>' : '<span class="badge badge-info">✦ New Session</span>'}
      </div>
      <div class="card-body">
        <div class="toolbar">
          <div class="field">
            <label for="markCourse">Course</label>
            <select id="markCourse" class="form-control" onchange="activeSessionCourse=this.value;render()">
              <option value="CSC-301" ${activeSessionCourse==="CSC-301"?"selected":""}>CSC-301 (HCI)</option>
              <option value="CSC-214" ${activeSessionCourse==="CSC-214"?"selected":""}>CSC-214 (DSA)</option>
            </select>
          </div>
          <div class="field">
            <label for="markDate">Session Date</label>
            <input id="markDate" type="date" class="form-control" value="${activeSessionDate}" onchange="activeSessionDate=this.value;render()">
          </div>
          <div class="field grow">
            <label for="markTopic">Lecture Topic</label>
            <input id="markTopic" class="form-control" value="${escapeHtml(existing ? existing.topic : "Usability Evaluation Session")}" ${locked?"disabled":""}>
          </div>
        </div>

        ${locked ? `
          <div class="banner banner-warn">
            <div><strong>Editing Disabled:</strong> This session (${activeSessionDate}) exceeds the ${state.meta.editLockHours}-hour edit window. Any change requires an escalated <strong>Administrator override</strong> with audit logging.</div>
          </div>
        ` : ""}

        <div class="table-wrap" style="border:1px solid var(--border);border-radius:var(--radius-sm);">
          <table>
            <thead>
              <tr><th>Roll Number</th><th>Student Name</th><th>Current %</th><th>Attendance Status</th></tr>
            </thead>
            <tbody>
              ${state.students.map(st => {
                const stats = computeStudentCourseStats(st.id, activeSessionCourse);
                const val = draft[st.id] || "Present";
                return `
                  <tr>
                    <td class="tabular"><strong>${st.id}</strong></td>
                    <td>${escapeHtml(st.name)}</td>
                    <td class="tabular ${stats.atRisk?"text-danger":""}">${stats.pct}%</td>
                    <td>
                      <select class="att-select" aria-label="Status for ${escapeHtml(st.name)}" ${locked?"disabled":""} onchange="setDraftStatus('${key}','${st.id}',this.value)">
                        <option value="Present" ${val==="Present"?"selected":""}>Present</option>
                        <option value="Absent" ${val==="Absent"?"selected":""}>Absent</option>
                        <option value="Late" ${val==="Late"?"selected":""}>Late</option>
                      </select>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>

        <div class="flex justify-between items-center mt-3" style="flex-wrap:wrap;gap:10px;">
          <div class="text-subtle" style="font-size:12px;">
            Showing ${state.students.length} students. Remember to save after making changes.
          </div>
          <div class="flex gap-2">
            <button type="button" class="btn btn-secondary" onclick="activeSessionDate='2026-12-23';render()">Load Past (Locked)</button>
            <button type="button" class="btn btn-primary" ${locked?"disabled":""} onclick="saveAttendanceSession('${key}')">Save Attendance</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function setDraftStatus(key, studentId, value) {
  if (!draftAttendance[key]) draftAttendance[key] = {};
  draftAttendance[key][studentId] = value;
}

let pendingSaveTopic = "";
function saveAttendanceSession(key) {
  const [courseCode, date] = key.split("__");
  const draft = draftAttendance[key];
  const topicInput = document.getElementById("markTopic");
  pendingSaveTopic = topicInput ? (topicInput.value.trim() || "Regular Lecture") : "Regular Lecture";

  let p = 0, a = 0, l = 0;
  Object.values(draft).forEach(v => { if (v === "Present") p++; else if (v === "Absent") a++; else l++; });

  const existing = state.sessions.find(s => s.courseCode === courseCode && s.date === date);
  if (existing && existing.locked) {
    showToast("Cannot overwrite a locked session.", "error");
    return;
  }

  openModal(
    "Confirm Save Attendance",
    `<p>Save attendance for <strong>${courseCode}</strong> on <strong>${date}</strong>?</p>
     <div class="banner banner-info" style="margin-bottom:0">
       <div><strong>Summary:</strong> ${p} Present &nbsp;|&nbsp; ${a} Absent &nbsp;|&nbsp; ${l} Late (Total: ${p+a+l})</div>
     </div>
     <p class="form-hint mt-2">Topic: ${escapeHtml(pendingSaveTopic)}. This action will be recorded in the system Audit Trail.</p>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
     <button class="btn btn-primary" onclick="confirmSaveSession('${key}')">Confirm & Save</button>`
  );
}

function confirmSaveSession(key) {
  const topic = pendingSaveTopic || "Regular Lecture";
  const [courseCode, date] = key.split("__");
  const draft = deepClone(draftAttendance[key]);
  let p = 0, a = 0, l = 0;
  Object.values(draft).forEach(v => { if (v === "Present") p++; else if (v === "Absent") a++; else l++; });

  const existing = state.sessions.find(s => s.courseCode === courseCode && s.date === date);
  if (existing) {
    existing.records = draft;
    existing.topic = topic;
    existing.savedAt = `${state.meta.today} 18:05`;
    addAudit("UPDATED_SESSION", `${courseCode} • ${date}`, `Updated records (${p} P, ${a} A, ${l} L).`);
  } else {
    state.sessions.push({
      id: `SES-${1001 + state.sessions.length}`,
      courseCode,
      date,
      topic,
      locked: false,
      savedAt: `${state.meta.today} 18:05`,
      markedBy: state.users.teacher.name,
      records: draft
    });
    addAudit("MARKED_SESSION", `${courseCode} • ${date}`, `Saved new session (${p} P, ${a} A, ${l} L).`);
  }
  saveState();
  closeModal();
  showToast(`Attendance saved for ${courseCode} (${date}): ${p}P / ${a}A / ${l}L.`, "success");
  render();
}

/* ---------- SEARCH & FILTER RECORDS (Teacher & Admin) ---------- */
function renderRecordsPage(teacherScoped) {
  const allowedCourses = teacherScoped ? ["CSC-301", "CSC-214"] : state.courses.map(c => c.code);
  const q = (recordFilters.search || "").toLowerCase().trim();
  const selCourse = allowedCourses.includes(recordFilters.course) ? recordFilters.course : "ALL";
  const rows = [];

  state.students.forEach(st => {
    allowedCourses.forEach(code => {
      if (selCourse !== "ALL" && code !== selCourse) return;
      const stats = computeStudentCourseStats(st.id, code);
      if (recordFilters.atRiskOnly && !stats.atRisk) return;
      if (recordFilters.status === "Present" && stats.present === 0) return;
      if (recordFilters.status === "Absent" && stats.absent === 0) return;
      if (q && !st.name.toLowerCase().includes(q) && !st.id.toLowerCase().includes(q) && !code.toLowerCase().includes(q)) return;
      rows.push({ student: st, courseCode: code, ...stats });
    });
  });

  rows.sort((a, b) => a.pct - b.pct);

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Search & Filter Attendance Records</h2>
          <p class="card-desc">Showing ${rows.length} student-course records${teacherScoped ? " (scoped to your assigned courses)." : " (all courses)."}</p>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="advFiltersOpen=!advFiltersOpen;render()">
          ${advFiltersOpen ? "Hide" : "Advanced"} Filters ▾
        </button>
      </div>
      <div class="card-body">
        <div class="toolbar">
          <div class="field grow">
            <label for="searchBox">Search Student / Roll No / Course</label>
            <input id="searchBox" class="form-control" value="${escapeHtml(recordFilters.search)}" placeholder="e.g., Ayesha or 2023-CS-405" oninput="recordFilters.search=this.value">
          </div>
          <div class="field">
            <label for="courseSel">Course</label>
            <select id="courseSel" class="form-control" onchange="recordFilters.course=this.value">
              <option value="ALL" ${selCourse==="ALL"?"selected":""}>All Courses</option>
              ${allowedCourses.map(c => `<option value="${c}" ${selCourse===c?"selected":""}>${c}</option>`).join("")}
            </select>
          </div>
          <button class="btn btn-primary" onclick="render()">Apply</button>
          <button class="btn btn-secondary" onclick="recordFilters={course:'ALL',search:'',status:'ALL',atRiskOnly:false,dateFrom:'',dateTo:''};render()">Reset</button>
        </div>

        ${advFiltersOpen ? `
          <div class="adv-filters">
            <div class="toolbar mb-0">
              <div class="field">
                <label for="riskChk">Threshold Filter</label>
                <label style="display:flex;align-items:center;gap:6px;font-weight:500;padding:7px 0;">
                  <input id="riskChk" type="checkbox" ${recordFilters.atRiskOnly?"checked":""} onchange="recordFilters.atRiskOnly=this.checked;render()">
                  Only Below ${state.meta.minAttendanceThreshold}% (At Risk)
                </label>
              </div>
              <div class="field">
                <label for="stSel">Contains Status</label>
                <select id="stSel" class="form-control" onchange="recordFilters.status=this.value;render()">
                  <option value="ALL" ${recordFilters.status==="ALL"?"selected":""}>Any Status</option>
                  <option value="Absent" ${recordFilters.status==="Absent"?"selected":""}>Has Absences</option>
                  <option value="Present" ${recordFilters.status==="Present"?"selected":""}>Has Present Marks</option>
                </select>
              </div>
            </div>
          </div>
        ` : ""}

        <div class="table-wrap mt-3">
          <table>
            <thead>
              <tr><th>Roll No</th><th>Student Name</th><th>Course</th><th>P / L / A</th><th>Total</th><th>Attendance %</th><th>Eligibility</th></tr>
            </thead>
            <tbody>
              ${rows.length === 0 ? `<tr><td colspan="7" class="empty-state"><strong>No matching records</strong>Try adjusting your search or filter criteria.</td></tr>` :
                rows.map(r => `
                  <tr class="${r.atRisk ? "row-risk" : ""}">
                    <td class="tabular"><strong>${r.student.id}</strong></td>
                    <td>${escapeHtml(r.student.name)}</td>
                    <td>${r.courseCode}</td>
                    <td class="tabular">${r.present} / ${r.late} / ${r.absent}</td>
                    <td class="tabular">${r.total}</td>
                    <td class="tabular"><strong>${r.pct}%</strong></td>
                    <td>${r.atRisk ? '<span class="badge badge-risk">⚠ Below 75%</span>' : '<span class="badge badge-present">✓ Eligible</span>'}</td>
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ---------- CORRECTION REQUESTS REVIEW (Teacher & Admin) ---------- */
function renderReviewRequests(role) {
  const list = role === "teacher"
    ? state.correctionRequests.filter(r => ["CSC-301", "CSC-214"].includes(r.courseCode))
    : state.correctionRequests;

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${role === "admin" ? "All Department Correction Requests" : "Course Correction Requests"}</h2>
          <p class="card-desc">Every approval or rejection updates attendance automatically and writes to the Audit Trail Log.</p>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>ID</th><th>Student</th><th>Course / Date</th><th>Change</th><th>Reason & Proof</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            ${list.map(r => {
              const canAct = (role === "teacher" && r.status === "Pending") || (role === "admin" && (r.status === "Escalated" || r.status === "Pending"));
              return `
                <tr>
                  <td class="tabular"><strong>${r.id}</strong></td>
                  <td>${escapeHtml(r.studentName)}<div class="text-subtle tabular" style="font-size:11px">${r.studentId}</div></td>
                  <td><strong>${r.courseCode}</strong><div class="text-subtle tabular" style="font-size:11.5px">${r.date}</div></td>
                  <td>${r.currentStatus} → <strong>${r.requestedStatus}</strong></td>
                  <td style="max-width:250px">${escapeHtml(r.reason)}${r.evidence ? `<div class="form-hint">📎 ${escapeHtml(r.evidence)}</div>`:""}${r.reviewerNote ? `<div class="form-hint"><em>Note: ${escapeHtml(r.reviewerNote)}</em></div>`:""}</td>
                  <td>${statusBadge(r.status)}</td>
                  <td>
                    ${canAct ? `
                      <div class="flex gap-2" style="flex-wrap:wrap">
                        <button class="btn btn-success btn-sm" onclick="openDecisionModal('${r.id}','Approved')">Approve</button>
                        <button class="btn btn-danger btn-sm" onclick="openDecisionModal('${r.id}','Rejected')">Reject</button>
                        ${role === "teacher" ? `<button class="btn btn-secondary btn-sm" onclick="openDecisionModal('${r.id}','Escalated')">Escalate</button>` : ""}
                      </div>
                    ` : `<span class="text-subtle" style="font-size:11.5px">${r.reviewedBy ? `By ${escapeHtml(r.reviewedBy)}` : "No action"}</span>`}
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openDecisionModal(reqId, decision) {
  const req = state.correctionRequests.find(r => r.id === reqId);
  if (!req) return;
  openModal(
    `${decision === "Approved" ? "Approve" : decision === "Rejected" ? "Reject" : "Escalate"} Request ${req.id}`,
    `<p><strong>${escapeHtml(req.studentName)}</strong> (${req.studentId}) — ${req.courseCode} on ${req.date}<br>
     Requested change: <strong>${req.currentStatus} → ${req.requestedStatus}</strong></p>
     <div class="form-group">
       <label for="decNote">Reviewer Note ${decision === "Rejected" ? "*" : "(Recommended)"}</label>
       <textarea id="decNote" class="form-control" placeholder="Record reason for audit trail..."></textarea>
     </div>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
     <button class="btn ${decision==="Approved"?"btn-success":decision==="Rejected"?"btn-danger":"btn-primary"}" onclick="applyDecision('${req.id}','${decision}')">Confirm ${decision}</button>`
  );
}

function applyDecision(reqId, decision) {
  const req = state.correctionRequests.find(r => r.id === reqId);
  const note = document.getElementById("decNote").value.trim();
  if (decision === "Rejected" && !note) {
    showToast("Please provide a brief reason before rejecting.", "warn");
    return;
  }
  req.status = decision;
  req.escalated = decision === "Escalated";
  req.reviewerNote = note || (decision === "Approved" ? "Verified and updated." : "Escalated for admin override.");
  req.reviewedBy = state.users[currentRole].name;

  if (decision === "Approved") {
    const ses = state.sessions.find(s => s.courseCode === req.courseCode && s.date === req.date);
    if (ses) ses.records[req.studentId] = req.requestedStatus;
    addAudit("APPROVED_CORRECTION", `${req.id} • ${req.studentId}`, `Changed ${req.courseCode} (${req.date}) ${req.currentStatus} → ${req.requestedStatus}. Note: ${req.reviewerNote}`);
  } else if (decision === "Rejected") {
    addAudit("REJECTED_CORRECTION", `${req.id} • ${req.studentId}`, `Rejected ${req.courseCode} (${req.date}). Reason: ${req.reviewerNote}`);
  } else {
    addAudit("ESCALATED_REQUEST", `${req.id} • ${req.studentId}`, `Escalated to Admin. Note: ${req.reviewerNote}`);
  }
  saveState();
  closeModal();
  showToast(`Request ${req.id} marked as ${decision}. Audit trail updated.`, "success");
  render();
}

/* ---------- REPORTS & CSV EXPORT ---------- */
function renderReportsPage(role) {
  const allowedCourses = role === "teacher" ? ["CSC-301", "CSC-214"] : state.courses.map(c => c.code);
  const selCourse = recordFilters.reportCourse && allowedCourses.includes(recordFilters.reportCourse) ? recordFilters.reportCourse : allowedCourses[0];
  const maskNames = !!recordFilters.maskPrivacy;

  const course = getCourseByCode(selCourse);
  const avg = computeCourseAverage(selCourse);
  const rows = state.students.map((st, idx) => ({
    student: st,
    displayName: maskNames ? `Student #${String(idx+1).padStart(2,"0")}` : st.name,
    displayId: maskNames ? `ANON-${String(idx+1).padStart(3,"0")}` : st.id,
    ...computeStudentCourseStats(st.id, selCourse)
  }));

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Attendance Summary Report — ${selCourse}</h2>
          <p class="card-desc">${escapeHtml(course ? course.name : "")} • Avg: ${avg.avg}% • At Risk (&lt;75%): ${avg.atRiskCount} students</p>
        </div>
        <div class="flex gap-2 no-print" style="flex-wrap:wrap">
          <button class="btn btn-secondary btn-sm" onclick="window.print()">🖨 Print View</button>
          <button class="btn btn-primary btn-sm" onclick="exportReportCsv('${selCourse}', ${maskNames})">⬇ Generate Report (CSV)</button>
        </div>
      </div>
      <div class="card-body">
        <div class="toolbar no-print">
          <div class="field">
            <label for="repCourse">Select Course</label>
            <select id="repCourse" class="form-control" onchange="recordFilters.reportCourse=this.value;render()">
              ${allowedCourses.map(c => `<option value="${c}" ${selCourse===c?"selected":""}>${c}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="maskToggle">Privacy Option</label>
            <label style="display:flex;align-items:center;gap:6px;padding:7px 0;font-weight:500;">
              <input id="maskToggle" type="checkbox" ${maskNames?"checked":""} onchange="recordFilters.maskPrivacy=this.checked;render()">
              Mask student identities in export
            </label>
          </div>
        </div>

        <div class="table-wrap" style="border:1px solid var(--border);border-radius:var(--radius-sm);">
          <table>
            <thead>
              <tr><th>Roll Number</th><th>Student Name</th><th>Present</th><th>Late</th><th>Absent</th><th>Total</th><th>%</th><th>Status</th></tr>
            </thead>
            <tbody>
              ${rows.map(r => `
                <tr class="${r.atRisk?"row-risk":""}">
                  <td class="tabular"><strong>${r.displayId}</strong></td>
                  <td>${escapeHtml(r.displayName)}</td>
                  <td class="tabular">${r.present}</td>
                  <td class="tabular">${r.late}</td>
                  <td class="tabular">${r.absent}</td>
                  <td class="tabular">${r.total}</td>
                  <td class="tabular"><strong>${r.pct}%</strong></td>
                  <td>${r.atRisk ? '<span class="badge badge-risk">Shortage</span>' : '<span class="badge badge-present">Eligible</span>'}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function exportReportCsv(courseCode, maskNames) {
  const header = ["RollNumber", "StudentName", "Course", "Present", "Late", "Absent", "Total", "Percentage", "Eligibility"];
  const lines = [header.join(",")];
  state.students.forEach((st, idx) => {
    const stats = computeStudentCourseStats(st.id, courseCode);
    const id = maskNames ? `ANON-${String(idx+1).padStart(3,"0")}` : st.id;
    const name = maskNames ? `Student ${String(idx+1).padStart(2,"0")}` : st.name;
    lines.push([id, `"${name}"`, courseCode, stats.present, stats.late, stats.absent, stats.total, `${stats.pct}%`, stats.atRisk ? "Shortage (<75%)" : "Eligible"].join(","));
  });
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `attendance_${courseCode}_${state.meta.today}${maskNames ? "_masked" : ""}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  addAudit("EXPORTED_REPORT", courseCode, `Exported CSV (${maskNames ? "privacy-masked" : "identifiable"}).`);
  showToast(`CSV downloaded: attendance_${courseCode}_${state.meta.today}.csv`, "success");
}

/* ---------- ADMIN VIEWS ---------- */
function renderAdminDashboard() {
  const avgs = state.courses.map(c => ({ course: c, ...computeCourseAverage(c.code) }));
  const overallAvg = Math.round((avgs.reduce((s, x) => s + x.avg, 0) / avgs.length) * 10) / 10;
  const escalated = state.correctionRequests.filter(r => r.status === "Escalated").length;
  const totalRisk = avgs.reduce((s, x) => s + x.atRiskCount, 0);

  return `
    <div class="kpi-grid">
      <div class="kpi-card info">
        <div class="kpi-label">Department Avg Attendance</div>
        <div class="kpi-value tabular">${overallAvg}%</div>
        <div class="kpi-foot">${state.courses.length} active CS courses</div>
      </div>
      <div class="kpi-card warn">
        <div class="kpi-label">Escalated Overrides</div>
        <div class="kpi-value tabular">${escalated}</div>
        <div class="kpi-foot">Locked sessions needing Admin review</div>
      </div>
      <div class="kpi-card alert">
        <div class="kpi-label">Total Shortage Alerts</div>
        <div class="kpi-value tabular">${totalRisk}</div>
        <div class="kpi-foot">Student-course records &lt;75%</div>
      </div>
      <div class="kpi-card good">
        <div class="kpi-label">Audit Log Entries</div>
        <div class="kpi-value tabular">${state.auditLogs.length}</div>
        <div class="kpi-foot">Full modification traceability</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card mb-0">
        <div class="card-header">
          <h2 class="card-title">Course Attendance Health</h2>
          <button class="btn btn-secondary btn-sm" onclick="navigate('reports')">Open Reports</button>
        </div>
        <div class="card-body">
          ${avgs.map(a => {
            const cls = a.avg < 78 ? "risk" : a.avg < 85 ? "warn" : "good";
            return `
              <div class="course-bar-row">
                <div class="course-bar-name"><strong>${a.course.code}</strong><div class="text-subtle" style="font-size:11.5px">${escapeHtml(a.course.instructorName)}</div></div>
                <div><div class="progress-track"><div class="progress-fill ${cls}" style="width:${a.avg}%"></div></div>
                <div class="text-subtle" style="font-size:11px;margin-top:3px">${a.atRiskCount} students below 75%</div></div>
                <div class="text-right tabular"><strong>${a.avg}%</strong></div>
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <div class="card mb-0">
        <div class="card-header">
          <h2 class="card-title">Recent Audit Activity</h2>
          <button class="btn btn-ghost btn-sm" onclick="navigate('audit')">Full Log →</button>
        </div>
        <div class="card-body">
          ${state.auditLogs.slice(0, 5).map(l => `
            <div style="border-bottom:1px solid var(--border);padding:8px 0;font-size:12.5px;">
              <div class="flex justify-between gap-2"><strong>${escapeHtml(l.action.replace(/_/g," "))}</strong><span class="text-subtle tabular" style="font-size:11px">${l.timestamp}</span></div>
              <div class="text-muted">${escapeHtml(l.details)}</div>
            </div>
          `).join("")}
        </div>
      </div>
    </div>
  `;
}

function renderAuditPage() {
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">System Audit Trail Log (Read-Only)</h2>
          <p class="card-desc">Prevents unauthorized silent edits by recording actor, timestamp, and reason for every change.</p>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Log ID</th><th>Timestamp</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr>
          </thead>
          <tbody>
            ${state.auditLogs.map(l => `
              <tr>
                <td class="tabular"><strong>${l.id}</strong></td>
                <td class="tabular text-subtle">${l.timestamp}</td>
                <td>${escapeHtml(l.actor)}</td>
                <td><span class="badge badge-info">${escapeHtml(l.action)}</span></td>
                <td><strong>${escapeHtml(l.target)}</strong></td>
                <td>${escapeHtml(l.details)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderSettingsPage() {
  return `
    <div class="card">
      <div class="card-header"><h2 class="card-title">Attendance & Security Policies</h2></div>
      <div class="card-body">
        <div class="form-grid">
          <div class="form-group">
            <label for="polThresh">Minimum Eligibility Threshold (%)</label>
            <input id="polThresh" type="number" min="50" max="95" class="form-control" value="${state.meta.minAttendanceThreshold}">
            <span class="form-hint">Students below this threshold are flagged At Risk.</span>
          </div>
          <div class="form-group">
            <label for="polLock">Teacher Edit Lock Window (Hours)</label>
            <input id="polLock" type="number" min="12" max="168" class="form-control" value="${state.meta.editLockHours}">
            <span class="form-hint">Sessions older than this require Admin override.</span>
          </div>
        </div>
        <button class="btn btn-primary" onclick="savePolicies()">Save Policy Changes</button>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><h2 class="card-title">Role-Based Access Control (RBAC) Matrix</h2></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Permission</th><th>Student</th><th>Teacher</th><th>Admin</th></tr></thead>
          <tbody>
            <tr><td>View own attendance history</td><td>✓ Allowed</td><td>—</td><td>—</td></tr>
            <tr><td>View other students' attendance</td><td>✕ Blocked (Privacy)</td><td>✓ Assigned courses</td><td>✓ All courses</td></tr>
            <tr><td>Mark / edit unlocked attendance</td><td>✕ Blocked</td><td>✓ Within ${state.meta.editLockHours}h</td><td>✓ Override w/ log</td></tr>
            <tr><td>Edit locked session (&gt;${state.meta.editLockHours}h)</td><td>✕ Blocked</td><td>↑ Escalate only</td><td>✓ Logged override</td></tr>
            <tr><td>Export department CSV reports</td><td>✕ Blocked</td><td>✓ Own courses</td><td>✓ All (+ Masking)</td></tr>
            <tr><td>View immutable audit trail</td><td>✕ Blocked</td><td>✕ Blocked</td><td>✓ Read-only</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
}
function savePolicies() {
  const th = Number(document.getElementById("polThresh").value);
  const lk = Number(document.getElementById("polLock").value);
  if (th < 50 || th > 95 || lk < 12 || lk > 168) {
    showToast("Enter threshold (50–95%) and lock window (12–168h).", "error");
    return;
  }
  state.meta.minAttendanceThreshold = th;
  state.meta.editLockHours = lk;
  addAudit("POLICY_UPDATE", "System Settings", `Updated threshold to ${th}% and edit lock to ${lk}h.`);
  saveState();
  showToast("Policies updated and logged.", "success");
  render();
}

function renderHelpPage() {
  return `
    <div class="card">
      <div class="card-header"><h2 class="card-title">Attendance Policy & User Guide</h2></div>
      <div class="card-body">
        <p><strong>1. Eligibility Rule:</strong> You must maintain at least <strong>${state.meta.minAttendanceThreshold}%</strong> attendance in each course. Both <em>Present</em> and <em>Late</em> count as attended; <em>Late</em> is flagged for discipline tracking.</p>
        <p><strong>2. Privacy Guarantee:</strong> Only you, your course teacher, and authorized academic administrators can view your attendance record. Other students can never view your data.</p>
        <p><strong>3. Correction Workflow:</strong> If a lecture is marked incorrectly, submit a <strong>Correction Request</strong> with the course code, date, and optional proof. Sessions older than <strong>${state.meta.editLockHours} hours</strong> are locked and automatically escalated to the Administrator.</p>
        <p><strong>4. Accessibility:</strong> All controls support keyboard navigation (<code>Tab</code> / <code>Enter</code> / <code>Esc</code>), clear focus outlines, high-contrast colors (WCAG 2.1 AA), and mobile screen sizes.</p>
      </div>
    </div>
  `;
}

/* ---------- MODAL & TOAST ---------- */
function openModal(title, bodyHtml, footHtml) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = bodyHtml;
  document.getElementById("modalFoot").innerHTML = footHtml;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function closeModal() {
  document.getElementById("modalBackdrop").classList.add("hidden");
}
function showToast(msg, type = "info") {
  const c = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

/* ---------- QUICK TAP-ONLY FEEDBACK → WHATSAPP ---------- */
const QF_ISSUE_OPTIONS = [
  "Nothing (looks good)",
  "Marking dropdowns feel slow",
  "Request form needs auto-fill",
  "Hard to find <75% filter",
  "Table cuts off on phone",
  "Admin queue needs status tabs",
  "Colors / icons / text unclear",
  "Other"
];

let qfData = {
  rating: 0,
  tried: "All 3",
  tech: "Moderate",
  clarity: "4",
  speed: "4",
  privacy: "4",
  useAgain: "Yes",
  issues: [],
  otherText: ""
};

function openQuickFeedback() {
  const device = window.innerWidth <= 768 ? "Phone" : "Laptop";
  const showOther = qfData.issues.includes("Other");
  openModal(
    "Quick 15-Second Feedback (No Typing)",
    `<div class="qf-section">
       <label>1. Overall ease of use? *</label>
       <div class="star-row" role="group" aria-label="Overall rating out of 5">
         ${[1,2,3,4,5].map(n => `<button type="button" class="star-btn ${qfData.rating===n?"selected":""}" data-star="${n}" onclick="selectQfStar(${n})">${n} ★</button>`).join("")}
       </div>
     </div>

     <div class="qf-section">
       <label>2. Which part did you try?</label>
       <div class="chip-row">
         ${["Student","Teacher","Admin","All 3"].map(v => `<button type="button" class="chip-btn ${qfData.tried===v?"selected":""}" onclick="setQfField('tried','${v}',this)">${v}</button>`).join("")}
       </div>
     </div>

     <div class="qf-section">
       <label>3. Your tech comfort level</label>
       <div class="chip-row">
         ${["Beginner","Moderate","Tech-Savvy"].map(v => `<button type="button" class="chip-btn ${qfData.tech===v?"selected":""}" onclick="setQfField('tech','${v}',this)">${v}</button>`).join("")}
       </div>
     </div>

     <div class="qf-section">
       <label>4. Quick ratings (1 = Poor, 5 = Great)</label>
       <div class="qf-mini-grid">
         <div>
           <label for="qfClarity">Alerts &amp; clarity</label>
           <select id="qfClarity" class="form-control" onchange="qfData.clarity=this.value">
             ${["5","4","3","2","1"].map(v => `<option value="${v}" ${qfData.clarity===v?"selected":""}>${v} / 5</option>`).join("")}
           </select>
         </div>
         <div>
           <label for="qfSpeed">Speed / steps</label>
           <select id="qfSpeed" class="form-control" onchange="qfData.speed=this.value">
             ${["5","4","3","2","1"].map(v => `<option value="${v}" ${qfData.speed===v?"selected":""}>${v} / 5</option>`).join("")}
           </select>
         </div>
         <div>
           <label for="qfPrivacy">Privacy trust</label>
           <select id="qfPrivacy" class="form-control" onchange="qfData.privacy=this.value">
             ${["5","4","3","2","1"].map(v => `<option value="${v}" ${qfData.privacy===v?"selected":""}>${v} / 5</option>`).join("")}
           </select>
         </div>
       </div>
     </div>

     <div class="qf-section">
       <label>5. Anything confusing? (Tap all that apply)</label>
       <div class="chip-row">
         ${QF_ISSUE_OPTIONS.map((opt, idx) => {
           const sel = qfData.issues.includes(opt);
           const cls = opt.startsWith("Nothing") ? "good" : "issue";
           return `<button type="button" class="chip-btn ${cls} ${sel?"selected":""}" onclick="toggleQfIssue(${idx}, this)">${escapeHtml(opt)}</button>`;
         }).join("")}
       </div>
       <input id="qfOther" class="form-control mt-2 ${showOther?"":"hidden"}" placeholder="Short note (optional)..." value="${escapeHtml(qfData.otherText)}" oninput="qfData.otherText=this.value">
     </div>

     <div class="qf-section mb-0">
       <label>6. Prefer this over paper / old portal?</label>
       <div class="chip-row">
         ${["Yes","Maybe","No"].map(v => `<button type="button" class="chip-btn ${qfData.useAgain===v?"selected":""}" onclick="setQfField('useAgain','${v}',this)">${v}</button>`).join("")}
       </div>
       <div class="form-hint mt-2">Auto-detected device: <strong>${device}</strong></div>
     </div>`,
    `<button type="button" class="btn btn-secondary btn-sm" onclick="copyQuickFeedback()">Copy Text</button>
     <button type="button" class="btn btn-success" onclick="sendQuickFeedbackWhatsApp()">Send on WhatsApp</button>`
  );
}
function selectQfStar(n) {
  qfData.rating = n;
  document.querySelectorAll(".star-btn").forEach(b => b.classList.toggle("selected", Number(b.dataset.star) === n));
}
function setQfField(field, val, btn) {
  qfData[field] = val;
  btn.parentElement.querySelectorAll(".chip-btn").forEach(b => b.classList.remove("selected"));
  btn.classList.add("selected");
}
function toggleQfIssue(idx, btn) {
  const opt = QF_ISSUE_OPTIONS[idx];
  const isNone = opt === "Nothing (looks good)";
  if (isNone) {
    qfData.issues = qfData.issues.includes(opt) ? [] : [opt];
  } else {
    qfData.issues = qfData.issues.filter(x => x !== "Nothing (looks good)");
    if (qfData.issues.includes(opt)) qfData.issues = qfData.issues.filter(x => x !== opt);
    else qfData.issues.push(opt);
  }
  btn.parentElement.querySelectorAll(".chip-btn").forEach((b, i) => {
    b.classList.toggle("selected", qfData.issues.includes(QF_ISSUE_OPTIONS[i]));
  });
  const otherEl = document.getElementById("qfOther");
  if (otherEl) otherEl.classList.toggle("hidden", !qfData.issues.includes("Other"));
}
function buildQuickFeedbackText() {
  const device = window.innerWidth <= 768 ? "Phone" : "Laptop";
  const issuesList = qfData.issues.map(i => i === "Other" && qfData.otherText.trim() ? `Other: ${qfData.otherText.trim()}` : i);
  return [
    "AttendEase v1 Review",
    `Device: ${device} | Tech: ${qfData.tech} | Tried: ${qfData.tried}`,
    `Ease: ${qfData.rating}/5 | Clarity: ${qfData.clarity}/5 | Speed: ${qfData.speed}/5 | Privacy: ${qfData.privacy}/5`,
    `Prefer vs old: ${qfData.useAgain}`,
    `Issues: ${issuesList.length ? issuesList.join(", ") : "None selected"}`
  ].join("\n");
}
function sendQuickFeedbackWhatsApp() {
  if (!qfData.rating) {
    showToast("Please tap a star rating (1–5) at the top first.", "warn");
    return;
  }
  const url = `https://wa.me/?text=${encodeURIComponent(buildQuickFeedbackText())}`;
  window.open(url, "_blank", "noopener");
  showToast("Opening WhatsApp — pick the chat and hit Send!", "success");
  closeModal();
}
function copyQuickFeedback() {
  if (!qfData.rating) {
    showToast("Please tap a star rating (1–5) at the top first.", "warn");
    return;
  }
  const txt = buildQuickFeedbackText();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast("Feedback copied! Paste it into WhatsApp.", "success"));
  } else {
    prompt("Copy this feedback:", txt);
  }
}

/* ---------- USABILITY TEST RECORDER (Facilitator Helper) ---------- */
function toggleRecorder() {
  const open = document.getElementById("recorderDrawer").classList.toggle("open");
  document.body.classList.toggle("recorder-open", open);
}
function startTask(idx) {
  if (recorderState.activeTask !== null) stopTask();
  recorderState.activeTask = idx;
  recorderState.startedAt = Date.now();
  recorderState.results[idx].status = "Running";
  const t = TEST_TASKS[idx];
  switchRole(t.role);
  clearInterval(timerInterval);
  timerInterval = setInterval(renderRecorder, 250);
  renderRecorder();
}
function stopTask(finalStatus = "Pass") {
  const idx = recorderState.activeTask;
  if (idx === null) return;
  const elapsed = Math.round((Date.now() - recorderState.startedAt) / 100) / 10;
  recorderState.results[idx].seconds = Math.round((recorderState.results[idx].seconds + elapsed) * 10) / 10;
  recorderState.results[idx].status = finalStatus;
  recorderState.activeTask = null;
  recorderState.startedAt = null;
  clearInterval(timerInterval);
  saveRecorder();
  renderRecorder();
}
function addTaskError(idx) {
  recorderState.results[idx].errors += 1;
  saveRecorder();
  renderRecorder();
}
function resetRecorder() {
  if (!confirm("Clear current participant's timed results?")) return;
  clearInterval(timerInterval);
  recorderState.activeTask = null;
  recorderState.startedAt = null;
  recorderState.results = TEST_TASKS.map(t => ({ id: t.id, seconds: 0, errors: 0, status: "Not Run", note: "" }));
  recorderState.sus = 0;
  saveRecorder();
  renderRecorder();
}
function copyRecorderSummary() {
  const lines = [
    `Participant: ${recorderState.participant} | Tech Expertise: ${recorderState.expertise} | SUS/Satisfaction: ${recorderState.sus || "N/A"}/5`
  ];
  recorderState.results.forEach(r => {
    lines.push(`${r.id}: ${r.status} | Time: ${r.seconds}s | Errors: ${r.errors} | Note: ${r.note || "-"}`);
  });
  const txt = lines.join("\n");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast("Results copied! Paste into chat or your notes.", "success"));
  } else {
    prompt("Copy these results:", txt);
  }
}
function renderRecorder() {
  const body = document.getElementById("recorderBody");
  if (!body) return;
  const btn = document.getElementById("recorderBtn");
  if (btn) btn.classList.toggle("recording", recorderState.activeTask !== null);

  body.innerHTML = `
    <p class="text-subtle" style="margin-top:0">Use this helper during real user testing to capture genuine completion time, errors, and pass/fail for <strong>Rubric Criterion 4</strong>.</p>
    <div class="form-grid" style="gap:8px;margin-bottom:8px;">
      <div class="form-group mb-0">
        <label for="recP">Participant ID</label>
        <input id="recP" class="form-control" value="${escapeHtml(recorderState.participant)}" onchange="recorderState.participant=this.value;saveRecorder()">
      </div>
      <div class="form-group mb-0">
        <label for="recE">Tech Level</label>
        <select id="recE" class="form-control" onchange="recorderState.expertise=this.value;saveRecorder()">
          ${["Low","Moderate","High"].map(lvl => `<option ${recorderState.expertise===lvl?"selected":""}>${lvl}</option>`).join("")}
        </select>
      </div>
    </div>
    ${TEST_TASKS.map((t, i) => {
      const r = recorderState.results[i];
      const running = recorderState.activeTask === i;
      const liveSec = running ? Math.round((Date.now() - recorderState.startedAt) / 100) / 10 + r.seconds : r.seconds;
      return `
        <div class="task-card ${running ? "active" : ""}">
          <div class="task-card-top">
            <strong>${t.id} (${t.role})</strong>
            <span class="timer-pill">${liveSec.toFixed(1)}s</span>
          </div>
          <div class="text-muted" style="font-size:11.5px">${t.label}</div>
          <div class="task-metrics">
            ${running
              ? `<button class="btn btn-success btn-sm" onclick="stopTask('Pass')">Pass</button>
                 <button class="btn btn-danger btn-sm" onclick="stopTask('Fail')">Fail</button>`
              : `<button class="btn btn-primary btn-sm" onclick="startTask(${i})">${r.seconds>0?"Resume":"Start"}</button>`}
            <button class="btn btn-secondary btn-sm" onclick="addTaskError(${i})">+1 Error (${r.errors})</button>
            <span class="badge ${r.status==="Pass"?"badge-approved":r.status==="Fail"?"badge-rejected":"badge-neutral"}">${r.status}</span>
          </div>
          <input class="form-control mt-2" style="padding:5px 7px;font-size:11.5px" placeholder="Observation / think-aloud note..." value="${escapeHtml(r.note)}" onchange="recorderState.results[${i}].note=this.value;saveRecorder()">
        </div>
      `;
    }).join("")}
    <div class="form-group mt-2">
      <label for="recSat">Overall Satisfaction (1 = Very Poor, 5 = Excellent)</label>
      <select id="recSat" class="form-control" onchange="recorderState.sus=Number(this.value);saveRecorder()">
        <option value="0">—</option>
        ${[1,2,3,4,5].map(n => `<option value="${n}" ${recorderState.sus===n?"selected":""}>${n} / 5</option>`).join("")}
      </select>
    </div>
    <div class="flex gap-2" style="flex-wrap:wrap">
      <button class="btn btn-primary btn-sm" onclick="copyRecorderSummary()">Copy Summary</button>
      <button class="btn btn-secondary btn-sm" onclick="resetRecorder()">Reset Participant</button>
    </div>
  `;
}

// Close modal on Esc
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

// Boot (supports optional ?role=student|teacher|admin&page=... deep links)
(function initFromQuery() {
  try {
    const params = new URLSearchParams(window.location.search);
    const r = params.get("role");
    const p = params.get("page");
    if (r && ["student", "teacher", "admin"].includes(r)) {
      currentRole = r;
      document.querySelectorAll(".role-btn").forEach(b => b.classList.toggle("active", b.dataset.role === r));
    }
    if (p && PAGE_TITLES[currentRole] && PAGE_TITLES[currentRole][p]) {
      currentPage = p;
    }
    if (params.get("adv") === "1") advFiltersOpen = true;
    if (params.get("rec") === "1") {
      document.getElementById("recorderDrawer").classList.add("open");
      document.body.classList.add("recorder-open");
    }
  } catch (e) {}
})();
render();
