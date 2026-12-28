/* AttendEase v2.0 — Clean, Fast, Mobile-First Interactive Prototype
 * Built directly from v1.0 real user feedback & heuristic findings.
 */

const STORE_KEY = "attendease_ccp_v2_state";
const TEST_KEY  = "attendease_ccp_v2_tests";

const TASKS = [
  { id: "T1", role: "teacher", text: "Mark CSC-301 today, set Ali Hassan Absent, and save." },
  { id: "T2", role: "student", text: "Dispute CSC-301 (2026-12-23) directly from History." },
  { id: "T3", role: "teacher", text: "Find <75% students in CSC-301 using quick pill." },
  { id: "T4", role: "teacher", text: "Preview & export CSV report for CSC-301." },
  { id: "T5", role: "admin",   text: "Open Escalated tab, handle REQ-2038, check Audit." }
];

let state = loadState();
let role = "student";
let page = "dashboard";
let drafts = {};         // { "CSC-301__2026-12-28": { id: status } }
let dirtyKey = null;     // unsaved changes guard
let markCourse = "CSC-301";
let markDate = state.meta.today;
let filterState = { course: "ALL", search: "", pill: "ALL", stuCourse: "ALL", repCourse: "CSC-301", reqTab: "ALL", mask: false, asmCourse: "CSC-301", asmId: "" };
let pendingTopic = "";
let rec = loadRec();
let recTick = null;

function clone(o) { return JSON.parse(JSON.stringify(o)); }
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }

function loadState() {
  try { const r = localStorage.getItem(STORE_KEY); if (r) return JSON.parse(r); } catch (e) {}
  return clone(SEED_DATA);
}
function saveState() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} }
function resetDemoData() {
  if (!confirm("Reset demo data to defaults?")) return;
  state = clone(SEED_DATA); drafts = {}; dirtyKey = null; saveState();
  toast("Demo data reset.", "ok"); render();
}

function loadRec() {
  try { const r = localStorage.getItem(TEST_KEY); if (r) return JSON.parse(r); } catch (e) {}
  return { p: "P1", level: "Moderate", active: null, start: null, items: TASKS.map(t => ({ id: t.id, sec: 0, err: 0, st: "Idle", note: "" })), sat: 0 };
}
function saveRec() { try { localStorage.setItem(TEST_KEY, JSON.stringify(rec)); } catch (e) {} }

/* ---------- Helpers ---------- */
const getCourse = code => state.courses.find(c => c.code === code);
const courseSessions = code => state.sessions.filter(s => s.courseCode === code).sort((a,b) => a.date.localeCompare(b.date));

function stuCourseStats(sid, code) {
  const ss = courseSessions(code);
  let p = 0, l = 0, a = 0;
  ss.forEach(s => { const v = s.records[sid]; if (v === "Present") p++; else if (v === "Late") l++; else if (v === "Absent") a++; });
  const total = ss.length;
  const pct = total ? Math.round(((p + l) / total) * 1000) / 10 : 100;
  return { total, p, l, a, pct, risk: pct < state.meta.minAttendanceThreshold };
}
function stuOverall(sid) {
  let t = 0, att = 0;
  state.courses.forEach(c => { const s = stuCourseStats(sid, c.code); t += s.total; att += s.p + s.l; });
  return { total: t, att, pct: t ? Math.round((att / t) * 1000) / 10 : 100 };
}
function courseAvg(code) {
  let sum = 0, risk = 0;
  state.students.forEach(st => { const s = stuCourseStats(st.id, code); sum += s.pct; if (s.risk) risk++; });
  return { avg: Math.round((sum / state.students.length) * 10) / 10, risk };
}
function pendingCount(r) {
  if (r === "teacher") return state.correctionRequests.filter(x => x.status === "Pending" && ["CSC-301","CSC-214"].includes(x.courseCode)).length;
  if (r === "admin") return state.correctionRequests.filter(x => x.status === "Escalated").length;
  return state.correctionRequests.filter(x => x.studentId === state.users.student.id && x.status === "Pending").length;
}
function logAudit(action, target, details) {
  const d = new Date();
  const ts = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
  state.auditLogs.unshift({ id: `LOG-${903 + state.auditLogs.length}`, timestamp: ts, actor: state.users[role].name, action, target, details });
  saveState();
}
function badge(st) {
  const m = {
    Present: ["b-good", "● Present"], Absent: ["b-risk", "✕ Absent"], Late: ["b-warn", "◷ Late"],
    Pending: ["b-warn", "◷ Pending"], Approved: ["b-good", "✓ Approved"], Rejected: ["b-risk", "✕ Rejected"],
    Escalated: ["b-info", "↑ Escalated"], Published: ["b-good", "✓ Published"], Draft: ["b-warn", "✎ Draft"]
  };
  const [cls, txt] = m[st] || ["b-muted", st];
  return `<span class="badge ${cls}">${esc(txt)}</span>`;
}

/* ---------- Navigation ---------- */
const NAV = {
  student: [
    { id: "dashboard", label: "Home", short: "Home", ic: "⌂" },
    { id: "history",   label: "Attendance", short: "History", ic: "☰" },
    { id: "results",   label: "Results", short: "Results", ic: "★" },
    { id: "requests",  label: "Requests", short: "Disputes", ic: "✉", badge: true }
  ],
  teacher: [
    { id: "dashboard", label: "Home", short: "Home", ic: "⌂" },
    { id: "mark",      label: "Mark Sheet", short: "Mark", ic: "✓" },
    { id: "records",   label: "Students", short: "Filter", ic: "⌕" },
    { id: "results",   label: "Results", short: "Results", ic: "★" },
    { id: "requests",  label: "Requests", short: "Queue", ic: "✉", badge: true },
    { id: "reports",   label: "Reports", short: "Reports", ic: "▤" }
  ],
  admin: [
    { id: "dashboard", label: "Overview", short: "Home", ic: "⌂" },
    { id: "requests",  label: "Queue", short: "Queue", ic: "✉", badge: true },
    { id: "records",   label: "Records", short: "Records", ic: "⌕" },
    { id: "results",   label: "Results", short: "Results", ic: "★" },
    { id: "reports",   label: "Reports", short: "Reports", ic: "▤" },
    { id: "audit",     label: "Audit Log", short: "Audit", ic: "⛨" }
  ]
};

const TITLES = {
  dashboard: { student: "Dashboard", teacher: "Dashboard", admin: "Overview" },
  history:   { student: "Attendance History" },
  mark:      { teacher: "Mark Attendance" },
  records:   { teacher: "Search & Filter", admin: "All Records" },
  results:   { student: "My Results", teacher: "Upload Results", admin: "Results Status" },
  requests:  { student: "Correction Requests", teacher: "Review Requests", admin: "Correction Queue" },
  reports:   { teacher: "Reports & Export", admin: "Reports & Export" },
  audit:     { admin: "Audit Trail" }
};

function guardDirty(cb) {
  if (dirtyKey) {
    if (!confirm("You have unsaved attendance changes. Discard them?")) return;
    delete drafts[dirtyKey];
    dirtyKey = null;
  }
  cb();
}
function switchRole(r) {
  guardDirty(() => {
    role = r; page = "dashboard";
    document.querySelectorAll(".role-btn").forEach(b => b.classList.toggle("active", b.dataset.role === r));
    render();
  });
}
function go(p) {
  guardDirty(() => { page = p; render(); window.scrollTo({ top: 0, behavior: "instant" }); });
}

/* ---------- Render Shell ---------- */
function render() {
  const u = state.users[role];
  const cnt = pendingCount(role);

  document.getElementById("navList").innerHTML = NAV[role].map(n => `
    <li><button type="button" class="${page===n.id?"active":""}" onclick="go('${n.id}')">
      <span class="nav-icon">${n.ic}</span><span>${n.label}</span>
      ${n.badge && cnt ? `<span class="nav-badge">${cnt}</span>` : ""}
    </button></li>`).join("");

  // Mobile bottom nav (keep ≤5 primary tabs cleanly)
  const bItems = role === "teacher"
    ? NAV.teacher.filter(x => ["dashboard","mark","records","results","requests"].includes(x.id))
    : role === "admin"
      ? NAV.admin.filter(x => ["dashboard","requests","records","results","audit"].includes(x.id))
      : NAV.student;
  document.getElementById("bottomNav").innerHTML = bItems.map(n => `
    <button type="button" class="${page===n.id?"active":""}" onclick="go('${n.id}')">
      <span class="bn-ic">${n.ic}</span><span>${n.short}</span>
      ${n.badge && cnt ? `<span class="bn-dot">${cnt}</span>` : ""}
    </button>`).join("");

  document.getElementById("sidebarUser").innerHTML = `
    <div class="avatar">${u.initials}</div>
    <div class="user-meta"><strong>${esc(u.name)}</strong><span>${u.roleLabel} • ${u.id}</span></div>`;

  document.getElementById("pageTitle").textContent = TITLES[page]?.[role] || "AttendEase";
  document.getElementById("scopeChip").textContent = role === "student" ? "🔒 Private" : role === "teacher" ? "⛨ My Courses" : "⛨ Admin Audit";

  const el = document.getElementById("mainContent");
  if (role === "student") {
    if (page === "dashboard") el.innerHTML = viewStudentDash();
    else if (page === "history") el.innerHTML = viewStudentHistory();
    else if (page === "results") el.innerHTML = viewStudentResults();
    else if (page === "requests") el.innerHTML = viewStudentRequests();
  } else if (role === "teacher") {
    if (page === "dashboard") el.innerHTML = viewTeacherDash();
    else if (page === "mark") el.innerHTML = viewMarkSheet();
    else if (page === "records") el.innerHTML = viewRecords(true);
    else if (page === "results") el.innerHTML = viewTeacherResults();
    else if (page === "requests") el.innerHTML = viewReviewQueue("teacher");
    else if (page === "reports") el.innerHTML = viewReports("teacher");
  } else {
    if (page === "dashboard") el.innerHTML = viewAdminDash();
    else if (page === "requests") el.innerHTML = viewReviewQueue("admin");
    else if (page === "records") el.innerHTML = viewRecords(false);
    else if (page === "results") el.innerHTML = viewAdminResults();
    else if (page === "reports") el.innerHTML = viewReports("admin");
    else if (page === "audit") el.innerHTML = viewAudit();
  }
  renderRec();
}

/* ---------- STUDENT ---------- */
function viewStudentDash() {
  const sid = state.users.student.id;
  const ov = stuOverall(sid);
  const stats = state.courses.map(c => ({ c, ...stuCourseStats(sid, c.code) }));
  const risks = stats.filter(x => x.risk);
  const pend = pendingCount("student");

  return `
    ${risks.length ? `
      <div class="alert-strip" role="alert">
        <span><strong>⚠ Below 75%:</strong> ${risks.map(r => `${r.c.code} (${r.pct}%)`).join(", ")}</span>
        <button class="btn btn-danger btn-sm" onclick="go('history')">View &amp; Dispute</button>
      </div>` : ""}

    <div class="kpi-grid">
      <div class="kpi ${ov.pct < 75 ? "risk" : "good"}"><div class="kpi-lbl">Overall</div><div class="kpi-val tabular">${ov.pct}%</div><div class="kpi-sub">${ov.att}/${ov.total} classes</div></div>
      <div class="kpi"><div class="kpi-lbl">Courses</div><div class="kpi-val tabular">${state.courses.length}</div><div class="kpi-sub">Fall 2026</div></div>
      <div class="kpi ${risks.length ? "risk" : "good"}"><div class="kpi-lbl">At Risk</div><div class="kpi-val tabular">${risks.length}</div><div class="kpi-sub">&lt;${state.meta.minAttendanceThreshold}% limit</div></div>
      <div class="kpi ${pend ? "warn" : ""}"><div class="kpi-lbl">Disputes</div><div class="kpi-val tabular">${pend}</div><div class="kpi-sub">Pending review</div></div>
    </div>

    <div class="grid-2">
      <div class="card mb-0">
        <div class="card-head">
          <h2 class="card-title">Courses</h2>
          <button class="btn btn-secondary btn-sm" onclick="go('history')">History</button>
        </div>
        <div class="card-body">
          ${stats.map(s => {
            const cls = s.pct < 75 ? "risk" : s.pct < 82 ? "warn" : "good";
            return `
              <div class="course-row">
                <div class="course-name"><strong>${s.c.code}</strong><span>${esc(s.c.name)}</span></div>
                <div class="track-wrap">
                  <div class="track"><div class="fill ${cls}" style="width:${s.pct}%"></div></div>
                  <div class="text-subtle" style="font-size:11px;margin-top:2px">P:${s.p} L:${s.l} A:${s.a}</div>
                </div>
                <div class="pct-col tabular ${s.risk?"text-danger":""}">${s.pct}%<small class="${s.risk?"text-danger":"text-good"}">${s.risk?"At Risk":"OK"}</small></div>
              </div>`;
          }).join("")}
        </div>
      </div>

      <div class="card mb-0">
        <div class="card-head">
          <h2 class="card-title">Quick Compare</h2>
          <button class="btn btn-ghost btn-sm" onclick="go('results')">Results →</button>
        </div>
        <div class="card-body">
          <div class="bar-chart">
            ${stats.map(s => {
              const col = s.pct < 75 ? "#b91c1c" : s.pct < 82 ? "#b45309" : "#0f766e";
              return `<div class="bar-col"><span class="bar-val tabular">${s.pct}%</span><div class="bar-rect" style="height:${Math.max(s.pct,10)}%;background:${col}"></div><span class="bar-lbl">${s.c.code}</span></div>`;
            }).join("")}
          </div>
        </div>
      </div>
    </div>`;
}

function viewStudentHistory() {
  const sid = state.users.student.id;
  const sel = filterState.stuCourse;
  const rows = [];
  state.sessions.forEach(s => {
    if (sel !== "ALL" && s.courseCode !== sel) return;
    if (s.records[sid]) rows.push({ code: s.courseCode, date: s.date, topic: s.topic, st: s.records[sid], locked: s.locked });
  });
  rows.sort((a,b) => b.date.localeCompare(a.date));

  return `
    <div class="pill-row">
      <button class="pill ${sel==="ALL"?"active":""}" onclick="filterState.stuCourse='ALL';render()">All</button>
      ${state.courses.map(c => `<button class="pill ${sel===c.code?"active":""}" onclick="filterState.stuCourse='${c.code}';render()">${c.code}</button>`).join("")}
    </div>
    <div class="card">
      <div class="card-head"><h2 class="card-title">Sessions (${rows.length})</h2></div>
      <div class="table-wrap">
        <table class="rtable">
          <thead><tr><th>Date</th><th>Course</th><th>Topic</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${rows.map(r => {
              const existing = state.correctionRequests.find(q => q.studentId===sid && q.courseCode===r.code && q.date===r.date);
              return `
                <tr class="${r.st==="Absent"?"row-risk":""}">
                  <td data-label="Date" class="tabular">${r.date}</td>
                  <td data-label="Course"><strong>${r.code}</strong></td>
                  <td data-label="Topic">${esc(r.topic)}</td>
                  <td data-label="Status">${badge(r.st)}</td>
                  <td data-label="Action">${
                    existing ? badge(existing.status)
                    : r.st === "Absent" || r.st === "Late"
                      ? `<button class="btn btn-secondary btn-sm" onclick="openDisputeModal('${r.code}','${r.date}','${r.st}',${r.locked})">Dispute</button>`
                      : `<span class="text-subtle">—</span>`
                  }</td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

function openDisputeModal(code, date, curStatus, locked) {
  openModal(
    `Dispute ${code} • ${date}`,
    `${locked ? `<div class="alert-strip warn"><span>Locked session (&gt;48h) — auto-escalates to Admin.</span></div>` : ""}
     <div class="form-group">
       <label>Change From → To</label>
       <div class="flex gap-2 items-center">
         ${badge(curStatus)} <span>→</span>
         <select id="dpTarget" class="input" style="width:auto">
           <option value="Present">Present</option>
           ${curStatus==="Absent" ? `<option value="Late">Late</option>` : ""}
         </select>
       </div>
     </div>
     <div class="form-group">
       <label for="dpProof">Proof file name (optional)</label>
       <input id="dpProof" class="input" placeholder="e.g., medical_slip.pdf">
     </div>
     <div class="form-group mb-0">
       <label for="dpReason">Reason *</label>
       <textarea id="dpReason" class="input" placeholder="Brief reason..."></textarea>
     </div>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
     <button class="btn btn-primary" onclick="submitDispute('${code}','${date}','${curStatus}',${locked})">Submit</button>`
  );
}

function submitDispute(code, date, curStatus, locked) {
  const reason = document.getElementById("dpReason").value.trim();
  if (!reason) { toast("Enter a short reason.", "warn"); return; }
  const target = document.getElementById("dpTarget").value;
  const proof = document.getElementById("dpProof").value.trim();
  const req = {
    id: `REQ-${2044 + state.correctionRequests.length}`,
    studentId: state.users.student.id,
    studentName: state.users.student.name,
    courseCode: code, date, currentStatus: curStatus, requestedStatus: target,
    reason, evidence: proof, submittedAt: state.meta.today,
    status: locked ? "Escalated" : "Pending",
    reviewerNote: locked ? "Auto-escalated (>48h lock)." : "", reviewedBy: ""
  };
  state.correctionRequests.unshift(req);
  logAudit("SUBMITTED_REQUEST", `${req.id} • ${code}`, `${curStatus} -> ${target} (${date}).`);
  saveState(); closeModal();
  toast(locked ? "Submitted & escalated to Admin." : "Dispute sent to teacher.", "ok");
  render();
}

function viewStudentResults() {
  const sid = state.users.student.id;
  const published = state.assessments.filter(a => a.status === "Published");
  const totalGot = published.reduce((s, a) => s + (Number(a.marks[sid]) || 0), 0);
  const totalMax = published.reduce((s, a) => s + a.maxMarks, 0);
  const avgPct = totalMax ? Math.round((totalGot / totalMax) * 1000) / 10 : 0;

  return `
    <div class="alert-strip info"><span><strong>Course Results</strong> — Added from v1 user feedback (private view).</span></div>
    <div class="kpi-grid">
      <div class="kpi good"><div class="kpi-lbl">Published Items</div><div class="kpi-val tabular">${published.length}</div><div class="kpi-sub">Across 4 courses</div></div>
      <div class="kpi"><div class="kpi-lbl">Weighted Score</div><div class="kpi-val tabular">${avgPct}%</div><div class="kpi-sub">${totalGot}/${totalMax} marks</div></div>
      <div class="kpi"><div class="kpi-lbl">Draft Pending</div><div class="kpi-val tabular">${state.assessments.filter(a=>a.status==="Draft").length}</div><div class="kpi-sub">Hidden until published</div></div>
      <div class="kpi"><div class="kpi-lbl">Privacy</div><div class="kpi-val" style="font-size:18px;padding-top:4px">Own Only</div><div class="kpi-sub">No peer marks</div></div>
    </div>
    <div class="card">
      <div class="card-head"><h2 class="card-title">Published Marks</h2></div>
      <div class="table-wrap">
        <table class="rtable">
          <thead><tr><th>Course</th><th>Assessment</th><th>Type</th><th>Score</th><th>%</th></tr></thead>
          <tbody>
            ${published.map(a => {
              const sc = Number(a.marks[sid]) || 0;
              const pct = Math.round((sc / a.maxMarks) * 1000) / 10;
              return `
                <tr>
                  <td data-label="Course"><strong>${a.courseCode}</strong></td>
                  <td data-label="Assessment">${esc(a.title)}</td>
                  <td data-label="Type"><span class="badge b-muted">${a.type}</span></td>
                  <td data-label="Score" class="tabular"><strong>${sc}</strong> / ${a.maxMarks}</td>
                  <td data-label="%" class="tabular">${pct}%</td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

function viewStudentRequests() {
  const mine = state.correctionRequests.filter(r => r.studentId === state.users.student.id);
  return `
    <div class="alert-strip info">
      <span>Fastest way: tap <strong>Dispute</strong> beside any Absent class in History.</span>
      <button class="btn btn-primary btn-sm" onclick="go('history')">Open History</button>
    </div>
    <div class="card">
      <div class="card-head"><h2 class="card-title">My Requests (${mine.length})</h2></div>
      <div class="table-wrap">
        <table class="rtable">
          <thead><tr><th>ID</th><th>Session</th><th>Change</th><th>Status</th><th>Note</th></tr></thead>
          <tbody>
            ${mine.map(r => `
              <tr>
                <td data-label="ID" class="tabular"><strong>${r.id}</strong></td>
                <td data-label="Session"><strong>${r.courseCode}</strong> • ${r.date}</td>
                <td data-label="Change">${r.currentStatus} → ${r.requestedStatus}</td>
                <td data-label="Status">${badge(r.status)}</td>
                <td data-label="Note" class="m-full text-muted">${esc(r.reviewerNote || "—")}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

/* ---------- TEACHER ---------- */
function viewTeacherDash() {
  const mine = ["CSC-301", "CSC-214"];
  const c1 = courseAvg("CSC-301"), c2 = courseAvg("CSC-214");
  const pend = pendingCount("teacher");
  return `
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-lbl">CSC-301 Avg</div><div class="kpi-val tabular">${c1.avg}%</div><div class="kpi-sub">${c1.risk} below 75%</div></div>
      <div class="kpi"><div class="kpi-lbl">CSC-214 Avg</div><div class="kpi-val tabular">${c2.avg}%</div><div class="kpi-sub">${c2.risk} below 75%</div></div>
      <div class="kpi warn"><div class="kpi-lbl">Pending Disputes</div><div class="kpi-val tabular">${pend}</div><div class="kpi-sub">Needs review</div></div>
      <div class="kpi"><div class="kpi-lbl">Draft Results</div><div class="kpi-val tabular">${state.assessments.filter(a=>mine.includes(a.courseCode)&&a.status==="Draft").length}</div><div class="kpi-sub">Ready to publish</div></div>
    </div>

    <div class="grid-2">
      <div class="card mb-0">
        <div class="card-head"><h2 class="card-title">My Courses</h2></div>
        <div class="card-body">
          ${mine.map(code => {
            const c = getCourse(code), av = courseAvg(code);
            return `
              <div style="border:1px solid var(--border);border-radius:10px;padding:13px;margin-bottom:10px;">
                <div class="flex justify-between items-center" style="flex-wrap:wrap;gap:8px;">
                  <div><strong>${c.code} — ${esc(c.name)}</strong><div class="text-subtle" style="font-size:12px">${c.schedule} • ${c.room} • ${av.avg}% avg</div></div>
                  <div class="flex gap-2" style="flex-wrap:wrap">
                    <button class="btn btn-primary btn-sm" onclick="markCourse='${code}';markDate=state.meta.today;go('mark')">Mark Today</button>
                    <button class="btn btn-secondary btn-sm" onclick="filterState.asmCourse='${code}';go('results')">Results</button>
                    <button class="btn btn-secondary btn-sm" onclick="filterState.course='${code}';filterState.pill='RISK';go('records')">At Risk (${av.risk})</button>
                  </div>
                </div>
              </div>`;
          }).join("")}
        </div>
      </div>

      <div class="card mb-0">
        <div class="card-head"><h2 class="card-title">Pending Disputes</h2><button class="btn btn-ghost btn-sm" onclick="go('requests')">All →</button></div>
        <div class="card-body">
          ${state.correctionRequests.filter(r => r.status==="Pending" && mine.includes(r.courseCode)).slice(0,3).map(r => `
            <div style="padding:9px 0;border-bottom:1px solid var(--border);">
              <div class="flex justify-between items-center"><strong>${esc(r.studentName)}</strong>${badge(r.status)}</div>
              <div class="text-subtle" style="font-size:12px">${r.courseCode} • ${r.date} (${r.currentStatus}→${r.requestedStatus})</div>
              <div class="flex gap-2 mt-2">
                <button class="btn btn-success btn-sm" onclick="openDecision('${r.id}','Approved')">Approve</button>
                <button class="btn btn-secondary btn-sm" onclick="openDecision('${r.id}','Rejected')">Reject</button>
              </div>
            </div>`).join("") || `<div class="empty">No pending disputes.</div>`}
        </div>
      </div>
    </div>`;
}

function getDraft(code, date) {
  const k = `${code}__${date}`;
  const ex = state.sessions.find(s => s.courseCode === code && s.date === date);
  if (!drafts[k]) {
    const m = {};
    state.students.forEach(s => m[s.id] = ex ? (ex.records[s.id] || "Present") : "Present");
    drafts[k] = m;
  }
  return { k, ex, d: drafts[k] };
}

function tally(map) {
  let p = 0, a = 0, l = 0;
  Object.values(map).forEach(v => { if (v === "Present") p++; else if (v === "Absent") a++; else l++; });
  return { p, a, l };
}

function viewMarkSheet() {
  const { k, ex, d } = getDraft(markCourse, markDate);
  const locked = !!(ex && ex.locked);
  const t = tally(d);

  return `
    <div class="card">
      <div class="card-body">
        <div class="toolbar mb-0">
          <div class="field">
            <label for="mkCourse">Course</label>
            <select id="mkCourse" class="input" onchange="guardDirty(()=>{markCourse=this.value;render();})">
              <option value="CSC-301" ${markCourse==="CSC-301"?"selected":""}>CSC-301 (HCI)</option>
              <option value="CSC-214" ${markCourse==="CSC-214"?"selected":""}>CSC-214 (DSA)</option>
            </select>
          </div>
          <div class="field">
            <label for="mkDate">Date</label>
            <input id="mkDate" type="date" class="input" value="${markDate}" onchange="guardDirty(()=>{markDate=this.value;render();})">
          </div>
          <div class="field grow">
            <label for="mkTopic">Topic</label>
            <input id="mkTopic" class="input" value="${esc(ex ? ex.topic : "Usability Lab")}" ${locked?"disabled":""}>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="guardDirty(()=>{markDate='2026-12-23';render();})">Load Locked</button>
        </div>
      </div>
    </div>

    ${locked ? `<div class="alert-strip warn"><span>🔒 Locked (&gt;48h). Changes require Admin override.</span></div>` : ""}

    <div class="sticky-mark-bar">
      <div class="tally-chips">
        <span class="badge b-good tabular" id="tP">P: ${t.p}</span>
        <span class="badge b-risk tabular" id="tA">A: ${t.a}</span>
        <span class="badge b-warn tabular" id="tL">L: ${t.l}</span>
        ${dirtyKey===k ? `<span class="badge b-info">Unsaved</span>` : ""}
      </div>
      <div class="flex gap-2">
        <button class="btn btn-secondary btn-sm" ${locked?"disabled":""} onclick="markAllPresent('${k}')">All P</button>
        <button class="btn btn-primary btn-sm" ${locked?"disabled":""} onclick="openSaveModal('${k}')">Save</button>
      </div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table class="rtable">
          <thead><tr><th>Roll No</th><th>Student</th><th>Current %</th><th>Status (1-Tap)</th></tr></thead>
          <tbody>
            ${state.students.map(st => {
              const s = stuCourseStats(st.id, markCourse);
              const val = d[st.id] || "Present";
              return `
                <tr class="${s.risk?"row-risk":""}">
                  <td data-label="Roll" class="tabular"><strong>${st.id}</strong></td>
                  <td data-label="Name">${esc(st.name)}</td>
                  <td data-label="Current %" class="tabular ${s.risk?"text-danger":""}">${s.pct}%</td>
                  <td data-label="Status">
                    <div class="pal-group" data-row="${st.id}">
                      <button type="button" class="pal-btn p ${val==="Present"?"on":""}" ${locked?"disabled":""} onclick="tapPAL('${k}','${st.id}','Present',this)" aria-label="Present">P</button>
                      <button type="button" class="pal-btn a ${val==="Absent"?"on":""}" ${locked?"disabled":""} onclick="tapPAL('${k}','${st.id}','Absent',this)" aria-label="Absent">A</button>
                      <button type="button" class="pal-btn l ${val==="Late"?"on":""}" ${locked?"disabled":""} onclick="tapPAL('${k}','${st.id}','Late',this)" aria-label="Late">L</button>
                    </div>
                  </td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

function tapPAL(key, sid, status, btn) {
  drafts[key][sid] = status;
  dirtyKey = key;
  const grp = btn.parentElement;
  grp.querySelectorAll(".pal-btn").forEach(b => b.classList.remove("on"));
  btn.classList.add("on");
  const t = tally(drafts[key]);
  const elP = document.getElementById("tP"), elA = document.getElementById("tA"), elL = document.getElementById("tL");
  if (elP) { elP.textContent = `P: ${t.p}`; elA.textContent = `A: ${t.a}`; elL.textContent = `L: ${t.l}`; }
}

function markAllPresent(key) {
  state.students.forEach(s => drafts[key][s.id] = "Present");
  dirtyKey = key;
  toast("All set to Present — tap Save to commit.", "info");
  render();
}

function openSaveModal(key) {
  const [code, date] = key.split("__");
  const t = tally(drafts[key]);
  const ti = document.getElementById("mkTopic");
  pendingTopic = ti ? (ti.value.trim() || "Lecture") : "Lecture";
  openModal(
    `Save ${code} • ${date}`,
    `<div class="tally-chips mb-0">
       <span class="badge b-good">Present: ${t.p}</span>
       <span class="badge b-risk">Absent: ${t.a}</span>
       <span class="badge b-warn">Late: ${t.l}</span>
     </div>
     <p class="text-subtle mt-2" style="font-size:12px">Topic: ${esc(pendingTopic)} • Logged to Audit Trail.</p>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
     <button class="btn btn-primary" onclick="commitSave('${key}')">Confirm &amp; Save</button>`
  );
}

function commitSave(key) {
  const [code, date] = key.split("__");
  const recCopy = clone(drafts[key]);
  const t = tally(recCopy);
  const ex = state.sessions.find(s => s.courseCode === code && s.date === date);
  if (ex) { ex.records = recCopy; ex.topic = pendingTopic; logAudit("UPDATED_SESSION", `${code} • ${date}`, `${t.p} P, ${t.a} A, ${t.l} L.`); }
  else {
    state.sessions.push({ id: `SES-${1001 + state.sessions.length}`, courseCode: code, date, topic: pendingTopic, locked: false, markedBy: state.users.teacher.name, records: recCopy });
    logAudit("MARKED_SESSION", `${code} • ${date}`, `${t.p} P, ${t.a} A, ${t.l} L.`);
  }
  dirtyKey = null; saveState(); closeModal();
  toast(`Saved ${code} (${t.p}P / ${t.a}A / ${t.l}L).`, "ok"); render();
}

/* ---------- SEARCH & FILTER (Quick Pills + Live Search!) ---------- */
function viewRecords(teacherScoped) {
  const allowed = teacherScoped ? ["CSC-301", "CSC-214"] : state.courses.map(c => c.code);
  const selC = allowed.includes(filterState.course) ? filterState.course : "ALL";
  const q = filterState.search.trim().toLowerCase();

  const rows = [];
  state.students.forEach(st => {
    allowed.forEach(code => {
      if (selC !== "ALL" && code !== selC) return;
      const s = stuCourseStats(st.id, code);
      if (filterState.pill === "RISK" && !s.risk) return;
      if (filterState.pill === "ABS" && s.a === 0) return;
      if (q && !st.name.toLowerCase().includes(q) && !st.id.toLowerCase().includes(q) && !code.toLowerCase().includes(q)) return;
      rows.push({ st, code, ...s });
    });
  });
  rows.sort((a,b) => a.pct - b.pct);

  return `
    <div class="pill-row">
      <button class="pill ${filterState.pill==="ALL"?"active":""}" onclick="filterState.pill='ALL';render()">All</button>
      <button class="pill risk ${filterState.pill==="RISK"?"active":""}" onclick="filterState.pill='RISK';render()">⚠ Below 75%</button>
      <button class="pill ${filterState.pill==="ABS"?"active":""}" onclick="filterState.pill='ABS';render()">Has Absences</button>
      <span class="text-subtle" style="margin-left:auto;font-size:12px" id="recCount">${rows.length} rows</span>
    </div>

    <div class="card">
      <div class="card-body">
        <div class="toolbar mb-0">
          <div class="field grow">
            <label for="liveSearch">Instant Search</label>
            <input id="liveSearch" class="input" value="${esc(filterState.search)}" placeholder="Name, roll no, or course..." oninput="filterState.search=this.value;renderRowsOnly(${teacherScoped})">
          </div>
          <div class="field">
            <label for="cFilt">Course</label>
            <select id="cFilt" class="input" onchange="filterState.course=this.value;render()">
              <option value="ALL" ${selC==="ALL"?"selected":""}>All Courses</option>
              ${allowed.map(c => `<option value="${c}" ${selC===c?"selected":""}>${c}</option>`).join("")}
            </select>
          </div>
          <button class="btn btn-secondary" onclick="filterState.course='ALL';filterState.search='';filterState.pill='ALL';render()">Reset</button>
        </div>
      </div>
      <div class="table-wrap">
        <table class="rtable">
          <thead><tr><th>Roll No</th><th>Student</th><th>Course</th><th>P / L / A</th><th>%</th><th>Status</th></tr></thead>
          <tbody id="recTbody">${renderRecordRows(rows)}</tbody>
        </table>
      </div>
    </div>`;
}

function renderRecordRows(rows) {
  if (!rows.length) return `<tr><td colspan="6" class="empty">No matching records.</td></tr>`;
  return rows.map(r => `
    <tr class="${r.risk?"row-risk":""}">
      <td data-label="Roll" class="tabular"><strong>${r.st.id}</strong></td>
      <td data-label="Student">${esc(r.st.name)}</td>
      <td data-label="Course">${r.code}</td>
      <td data-label="P/L/A" class="tabular">${r.p} / ${r.l} / ${r.a}</td>
      <td data-label="%" class="tabular"><strong>${r.pct}%</strong></td>
      <td data-label="Status">${r.risk ? `<span class="badge b-risk">⚠ Below 75%</span>` : `<span class="badge b-good">✓ Eligible</span>`}</td>
    </tr>`).join("");
}

function renderRowsOnly(teacherScoped) {
  const allowed = teacherScoped ? ["CSC-301", "CSC-214"] : state.courses.map(c => c.code);
  const selC = allowed.includes(filterState.course) ? filterState.course : "ALL";
  const q = filterState.search.trim().toLowerCase();
  const rows = [];
  state.students.forEach(st => allowed.forEach(code => {
    if (selC !== "ALL" && code !== selC) return;
    const s = stuCourseStats(st.id, code);
    if (filterState.pill === "RISK" && !s.risk) return;
    if (filterState.pill === "ABS" && s.a === 0) return;
    if (q && !st.name.toLowerCase().includes(q) && !st.id.toLowerCase().includes(q) && !code.toLowerCase().includes(q)) return;
    rows.push({ st, code, ...s });
  }));
  rows.sort((a,b) => a.pct - b.pct);
  const tb = document.getElementById("recTbody"), rc = document.getElementById("recCount");
  if (tb) tb.innerHTML = renderRecordRows(rows);
  if (rc) rc.textContent = `${rows.length} rows`;
}

/* ---------- RESULTS / ASSESSMENTS MODULE (Requested by WhatsApp Reviewers!) ---------- */
function viewTeacherResults() {
  const mine = ["CSC-301", "CSC-214"];
  const code = mine.includes(filterState.asmCourse) ? filterState.asmCourse : "CSC-301";
  const list = state.assessments.filter(a => a.courseCode === code);
  let active = list.find(a => a.id === filterState.asmId) || list[0];
  if (active) filterState.asmId = active.id;

  const vals = active ? state.students.map(s => Number(active.marks[s.id]) || 0) : [];
  const avg = vals.length ? Math.round((vals.reduce((a,b)=>a+b,0)/vals.length)*10)/10 : 0;

  return `
    <div class="alert-strip info">
      <span><strong>Assessments &amp; Results</strong> — Added based on user feedback (alongside attendance).</span>
      <button class="btn btn-primary btn-sm" onclick="openNewAssessment('${code}')">+ New Assessment</button>
    </div>

    <div class="pill-row">
      ${mine.map(c => `<button class="pill ${code===c?"active":""}" onclick="filterState.asmCourse='${c}';filterState.asmId='';render()">${c}</button>`).join("")}
      ${list.map(a => `<button class="pill ${active?.id===a.id?"active":""}" onclick="filterState.asmId='${a.id}';render()">${esc(a.title.split('—')[0].trim())}</button>`).join("")}
    </div>

    ${active ? `
      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">${esc(active.title)} (${active.maxMarks} marks)</h2>
            <span class="text-subtle" style="font-size:12px">Class Avg: ${avg}/${active.maxMarks} • ${badge(active.status)}</span>
          </div>
          <div class="flex gap-2" style="flex-wrap:wrap">
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">
              ⬆ Upload CSV <input type="file" accept=".csv" class="hidden" onchange="importMarksCsv(this,'${active.id}')">
            </label>
            <button class="btn btn-success btn-sm" onclick="publishAssessment('${active.id}')">${active.status==="Published"?"Save Changes":"Save & Publish"}</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="rtable">
            <thead><tr><th>Roll No</th><th>Student</th><th>Marks (/${active.maxMarks})</th><th>%</th></tr></thead>
            <tbody>
              ${state.students.map(st => {
                const v = Number(active.marks[st.id]) || 0;
                const pct = Math.round((v / active.maxMarks) * 100);
                return `
                  <tr>
                    <td data-label="Roll" class="tabular"><strong>${st.id}</strong></td>
                    <td data-label="Student">${esc(st.name)}</td>
                    <td data-label="Marks"><input type="number" step="0.5" min="0" max="${active.maxMarks}" class="mark-input" value="${v}" onchange="updateMark('${active.id}','${st.id}',this.value,${active.maxMarks})"></td>
                    <td data-label="%" class="tabular">${pct}%</td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>` : `<div class="empty">No assessments yet.</div>`}`;
}

function updateMark(asmId, sid, val, max) {
  const a = state.assessments.find(x => x.id === asmId);
  const num = Math.max(0, Math.min(max, Number(val) || 0));
  a.marks[sid] = num;
  saveState();
}
function publishAssessment(asmId) {
  const a = state.assessments.find(x => x.id === asmId);
  a.status = "Published";
  logAudit("RESULTS_UPLOADED", `${a.courseCode} • ${a.title}`, `Published marks (/${a.maxMarks}) for ${state.students.length} students.`);
  saveState(); toast(`${a.title} published.`, "ok"); render();
}
function openNewAssessment(code) {
  openModal(
    `New Assessment — ${code}`,
    `<div class="form-group"><label for="naTitle">Title *</label><input id="naTitle" class="input" placeholder="e.g., Quiz 2 — Accessibility"></div>
     <div class="form-grid">
       <div class="form-group"><label for="naType">Type</label><select id="naType" class="input"><option>Quiz</option><option>Assignment</option><option>Lab</option><option>Midterm</option><option>Final</option></select></div>
       <div class="form-group"><label for="naMax">Max Marks</label><input id="naMax" type="number" min="1" max="100" class="input" value="10"></div>
     </div>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
     <button class="btn btn-primary" onclick="createAssessment('${code}')">Create</button>`
  );
}
function createAssessment(code) {
  const title = document.getElementById("naTitle").value.trim();
  const type = document.getElementById("naType").value;
  const maxMarks = Math.max(1, Number(document.getElementById("naMax").value) || 10);
  if (!title) { toast("Enter a title.", "warn"); return; }
  const marks = {}; state.students.forEach(s => marks[s.id] = 0);
  const id = `ASM-${101 + state.assessments.length}`;
  state.assessments.push({ id, courseCode: code, title, type, maxMarks, weight: maxMarks, date: state.meta.today, status: "Draft", marks });
  filterState.asmId = id;
  logAudit("CREATED_ASSESSMENT", `${code} • ${title}`, `Created draft (${maxMarks} marks).`);
  saveState(); closeModal(); toast("Assessment created.", "ok"); render();
}
function importMarksCsv(input, asmId) {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const a = state.assessments.find(x => x.id === asmId);
    let updated = 0;
    reader.result.split(/\r?\n/).forEach(line => {
      const [id, m] = line.split(",").map(s => s?.trim());
      if (id && a.marks.hasOwnProperty(id) && !isNaN(Number(m))) {
        a.marks[id] = Math.max(0, Math.min(a.maxMarks, Number(m)));
        updated++;
      }
    });
    saveState();
    toast(updated ? `Imported ${updated} student marks.` : "Expected CSV format: RollNo,Marks", updated ? "ok" : "warn");
    render();
  };
  reader.readAsText(file);
}

function viewAdminResults() {
  return `
    <div class="card">
      <div class="card-head"><h2 class="card-title">Course Assessments Status</h2></div>
      <div class="table-wrap">
        <table class="rtable">
          <thead><tr><th>Course</th><th>Assessment</th><th>Date</th><th>Avg</th><th>Status</th></tr></thead>
          <tbody>
            ${state.assessments.map(a => {
              const vals = state.students.map(s => Number(a.marks[s.id]) || 0);
              const avg = Math.round((vals.reduce((x,y)=>x+y,0)/vals.length)*10)/10;
              return `
                <tr>
                  <td data-label="Course"><strong>${a.courseCode}</strong></td>
                  <td data-label="Assessment">${esc(a.title)}</td>
                  <td data-label="Date" class="tabular">${a.date}</td>
                  <td data-label="Avg" class="tabular">${avg}/${a.maxMarks}</td>
                  <td data-label="Status">${badge(a.status)}</td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

/* ---------- REQUEST QUEUE (Status Tabs!) ---------- */
function viewReviewQueue(r) {
  const base = r === "teacher" ? state.correctionRequests.filter(x => ["CSC-301","CSC-214"].includes(x.courseCode)) : state.correctionRequests;
  const tab = filterState.reqTab;
  const tabs = r === "admin" ? ["ALL","Escalated","Pending","Approved","Rejected"] : ["ALL","Pending","Approved","Rejected","Escalated"];
  const list = tab === "ALL" ? base : base.filter(x => x.status === tab);

  return `
    <div class="pill-row">
      ${tabs.map(t => {
        const c = t === "ALL" ? base.length : base.filter(x => x.status === t).length;
        return `<button class="pill ${tab===t?"active":""}" onclick="filterState.reqTab='${t}';render()">${t} (${c})</button>`;
      }).join("")}
    </div>
    <div class="card">
      <div class="table-wrap">
        <table class="rtable">
          <thead><tr><th>ID</th><th>Student</th><th>Session</th><th>Change</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${list.length ? list.map(q => {
              const act = (r==="teacher" && q.status==="Pending") || (r==="admin" && ["Escalated","Pending"].includes(q.status));
              return `
                <tr>
                  <td data-label="ID" class="tabular"><strong>${q.id}</strong></td>
                  <td data-label="Student">${esc(q.studentName)}</td>
                  <td data-label="Session"><strong>${q.courseCode}</strong> • ${q.date}</td>
                  <td data-label="Change">${q.currentStatus}→${q.requestedStatus}</td>
                  <td data-label="Reason" class="m-full">${esc(q.reason)}${q.evidence?` <span class="text-subtle">(${esc(q.evidence)})</span>`:""}</td>
                  <td data-label="Status">${badge(q.status)}</td>
                  <td data-label="Action">${act ? `
                    <div class="flex gap-2" style="flex-wrap:wrap">
                      <button class="btn btn-success btn-sm" onclick="openDecision('${q.id}','Approved')">Approve</button>
                      <button class="btn btn-danger btn-sm" onclick="openDecision('${q.id}','Rejected')">Reject</button>
                    </div>` : `<span class="text-subtle">${esc(q.reviewedBy || "—")}</span>`}</td>
                </tr>`;
            }).join("") : `<tr><td colspan="7" class="empty">No ${tab} requests.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

function openDecision(id, dec) {
  const q = state.correctionRequests.find(x => x.id === id);
  openModal(
    `${dec}: ${id}`,
    `<p style="margin-top:0"><strong>${esc(q.studentName)}</strong> • ${q.courseCode} (${q.date})<br>${q.currentStatus} → <strong>${q.requestedStatus}</strong></p>
     <div class="form-group mb-0"><label for="dn">Note ${dec==="Rejected"?"*":"(optional)"}</label><textarea id="dn" class="input" placeholder="Audit reason..."></textarea></div>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
     <button class="btn ${dec==="Approved"?"btn-success":"btn-danger"}" onclick="applyDecision('${id}','${dec}')">Confirm</button>`
  );
}
function applyDecision(id, dec) {
  const q = state.correctionRequests.find(x => x.id === id);
  const note = document.getElementById("dn").value.trim();
  if (dec === "Rejected" && !note) { toast("Note required to reject.", "warn"); return; }
  q.status = dec; q.reviewerNote = note || "Verified."; q.reviewedBy = state.users[role].name;
  if (dec === "Approved") {
    const s = state.sessions.find(x => x.courseCode === q.courseCode && x.date === q.date);
    if (s) s.records[q.studentId] = q.requestedStatus;
  }
  logAudit(dec==="Approved"?"APPROVED_CORRECTION":"REJECTED_CORRECTION", `${id} • ${q.studentId}`, `${q.courseCode} (${q.date}) — ${q.reviewerNote}`);
  saveState(); closeModal(); toast(`${id} ${dec}.`, "ok"); render();
}

/* ---------- REPORTS (With In-Page CSV Preview Modal!) ---------- */
function viewReports(r) {
  const allowed = r === "teacher" ? ["CSC-301","CSC-214"] : state.courses.map(c => c.code);
  const code = allowed.includes(filterState.repCourse) ? filterState.repCourse : allowed[0];
  const mask = filterState.mask;
  const av = courseAvg(code);

  return `
    <div class="card">
      <div class="card-head">
        <div><h2 class="card-title">${code} Report</h2><span class="text-subtle" style="font-size:12px">Avg ${av.avg}% • ${av.risk} below 75%</span></div>
        <div class="flex gap-2 no-print" style="flex-wrap:wrap">
          <button class="btn btn-secondary btn-sm" onclick="window.print()">Print</button>
          <button class="btn btn-primary btn-sm" onclick="openCsvPreview('${code}')">Preview &amp; Export CSV</button>
        </div>
      </div>
      <div class="card-body">
        <div class="pill-row no-print">
          ${allowed.map(c => `<button class="pill ${code===c?"active":""}" onclick="filterState.repCourse='${c}';render()">${c}</button>`).join("")}
          <label style="margin-left:auto;display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;cursor:pointer;">
            <input type="checkbox" ${mask?"checked":""} onchange="filterState.mask=this.checked;render()"> Mask Names/IDs
          </label>
        </div>
      </div>
      <div class="table-wrap">
        <table class="rtable">
          <thead><tr><th>Roll</th><th>Name</th><th>P / L / A</th><th>%</th><th>Status</th></tr></thead>
          <tbody>
            ${state.students.map((st,i) => {
              const s = stuCourseStats(st.id, code);
              return `
                <tr class="${s.risk?"row-risk":""}">
                  <td data-label="Roll" class="tabular"><strong>${mask?`ANON-${String(i+1).padStart(3,"0")}`:st.id}</strong></td>
                  <td data-label="Name">${mask?`Student ${i+1}`:esc(st.name)}</td>
                  <td data-label="P/L/A" class="tabular">${s.p} / ${s.l} / ${s.a}</td>
                  <td data-label="%" class="tabular"><strong>${s.pct}%</strong></td>
                  <td data-label="Status">${s.risk?`<span class="badge b-risk">Shortage</span>`:`<span class="badge b-good">Eligible</span>`}</td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

function openCsvPreview(code) {
  const mask = filterState.mask;
  const sample = state.students.slice(0,5).map((st,i) => {
    const s = stuCourseStats(st.id, code);
    return `${mask?`ANON-${String(i+1).padStart(3,"0")}`:st.id}, ${mask?`Student ${i+1}`:st.name}, ${s.pct}%, ${s.risk?"Shortage":"Eligible"}`;
  }).join("\n");
  openModal(
    `Export Preview — ${code}.csv`,
    `<div class="flex justify-between items-center mb-0">
       <span class="badge ${mask?"b-good":"b-warn"}">${mask?"🔒 Privacy Masked":"Identifiable Names"}</span>
       <label style="font-size:12px;display:flex;align-items:center;gap:5px;cursor:pointer">
         <input type="checkbox" ${mask?"checked":""} onchange="filterState.mask=this.checked;openCsvPreview('${code}')"> Mask IDs
       </label>
     </div>
     <pre style="background:#f1f5f9;border:1px solid var(--border);padding:10px;border-radius:8px;font-size:11.5px;overflow-x:auto;margin-top:10px;">Roll,Name,Pct,Status\n${esc(sample)}\n... (${state.students.length} total rows)</pre>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
     <button class="btn btn-primary" onclick="downloadCsv('${code}')">Download CSV</button>`
  );
}

function downloadCsv(code) {
  const mask = filterState.mask;
  const lines = ["RollNumber,StudentName,Course,Present,Late,Absent,Total,Percentage,Status"];
  state.students.forEach((st,i) => {
    const s = stuCourseStats(st.id, code);
    lines.push([mask?`ANON-${String(i+1).padStart(3,"0")}`:st.id, `"${mask?`Student ${i+1}`:st.name}"`, code, s.p, s.l, s.a, s.total, `${s.pct}%`, s.risk?"Shortage":"Eligible"].join(","));
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" }));
  a.download = `attendance_${code}_${state.meta.today}${mask?"_masked":""}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  logAudit("EXPORTED_REPORT", code, `CSV downloaded (${mask?"masked":"full"}).`);
  closeModal(); toast(`Downloaded ${a.download}`, "ok");
}

/* ---------- ADMIN ---------- */
function viewAdminDash() {
  const avs = state.courses.map(c => ({ c, ...courseAvg(c.code) }));
  const overall = Math.round((avs.reduce((s,x)=>s+x.avg,0)/avs.length)*10)/10;
  const escCnt = state.correctionRequests.filter(x => x.status === "Escalated").length;
  const risk = avs.reduce((s,x)=>s+x.risk,0);

  return `
    <div class="kpi-grid">
      <div class="kpi good"><div class="kpi-lbl">Dept Avg</div><div class="kpi-val tabular">${overall}%</div><div class="kpi-sub">4 courses</div></div>
      <div class="kpi ${escCnt?"warn":""}"><div class="kpi-lbl">Escalated</div><div class="kpi-val tabular">${escCnt}</div><div class="kpi-sub">Locked overrides</div></div>
      <div class="kpi risk"><div class="kpi-lbl">Shortages</div><div class="kpi-val tabular">${risk}</div><div class="kpi-sub">Below 75%</div></div>
      <div class="kpi"><div class="kpi-lbl">Audit Logs</div><div class="kpi-val tabular">${state.auditLogs.length}</div><div class="kpi-sub">Immutable</div></div>
    </div>

    <div class="grid-2">
      <div class="card mb-0">
        <div class="card-head"><h2 class="card-title">Course Health</h2><button class="btn btn-secondary btn-sm" onclick="go('reports')">Reports</button></div>
        <div class="card-body">
          ${avs.map(a => `
            <div class="course-row">
              <div class="course-name"><strong>${a.c.code}</strong><span>${esc(a.c.instructor)}</span></div>
              <div class="track-wrap"><div class="track"><div class="fill ${a.avg<86?"warn":"good"}" style="width:${a.avg}%"></div></div></div>
              <div class="pct-col tabular">${a.avg}%<small class="text-danger">${a.risk} risk</small></div>
            </div>`).join("")}
        </div>
      </div>

      <div class="card mb-0">
        <div class="card-head"><h2 class="card-title">Recent Audit</h2><button class="btn btn-ghost btn-sm" onclick="go('audit')">All →</button></div>
        <div class="card-body">
          ${state.auditLogs.slice(0,4).map(l => `
            <div style="padding:7px 0;border-bottom:1px solid var(--border);font-size:12.5px">
              <div class="flex justify-between"><strong>${esc(l.action.replace(/_/g," "))}</strong><span class="text-subtle tabular" style="font-size:11px">${l.timestamp}</span></div>
              <div class="text-muted">${esc(l.details)}</div>
            </div>`).join("")}
        </div>
      </div>
    </div>`;
}

function viewAudit() {
  return `
    <div class="card">
      <div class="card-head"><h2 class="card-title">Immutable Audit Log (${state.auditLogs.length})</h2></div>
      <div class="table-wrap">
        <table class="rtable">
          <thead><tr><th>ID</th><th>Time</th><th>Actor</th><th>Action</th><th>Details</th></tr></thead>
          <tbody>
            ${state.auditLogs.map(l => `
              <tr>
                <td data-label="ID" class="tabular"><strong>${l.id}</strong></td>
                <td data-label="Time" class="tabular text-subtle">${l.timestamp}</td>
                <td data-label="Actor">${esc(l.actor)}</td>
                <td data-label="Action"><span class="badge b-info">${esc(l.action)}</span></td>
                <td data-label="Details" class="m-full">${esc(l.details)}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

/* ---------- HELP MODAL (Available to ALL Roles!) ---------- */
function openHelpModal() {
  openModal(
    "Policy & Shortcuts",
    `<ul style="padding-left:18px;margin:0;line-height:1.65;font-size:13px">
      <li><strong>75% rule:</strong> Present + Late count as attended.</li>
      <li><strong>48h lock:</strong> Older sessions require Admin override.</li>
      <li><strong>Privacy:</strong> Students see only their own records; exports can mask names/IDs.</li>
      <li><strong>Shortcuts:</strong> <code>Tab</code> move · <code>Esc</code> close modal.</li>
    </ul>`,
    `<button class="btn btn-primary" onclick="closeModal()">Got it</button>`
  );
}

/* ---------- MODAL & TOAST ---------- */
function openModal(t, body, foot) {
  document.getElementById("modalTitle").textContent = t;
  document.getElementById("modalBody").innerHTML = body;
  document.getElementById("modalFoot").innerHTML = foot;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function closeModal() { document.getElementById("modalBackdrop").classList.add("hidden"); }
function toast(msg, type = "info") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.getElementById("toasts").appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

/* ---------- QUICK TAP-ONLY FEEDBACK (v2) ---------- */
const QF_ISSUES = ["None (great!)", "Still cluttered", "Hard to find filter", "Mobile layout issue", "Results upload issue", "Other"];
let qf = { rating: 0, tried: "All 3", tech: "Moderate", clarity: "5", speed: "5", privacy: "5", use: "Yes", issues: [], other: "" };

function openQuickFeedback() {
  openModal(
    "Quick v2 Feedback (No Typing)",
    `<div class="qf-sec">
       <label>1. Overall rating? *</label>
       <div class="star-row">${[1,2,3,4,5].map(n => `<button type="button" class="star-btn ${qf.rating===n?"selected":""}" data-s="${n}" onclick="qf.rating=${n};document.querySelectorAll('.star-btn').forEach(b=>b.classList.toggle('selected',Number(b.dataset.s)===${n}))">${n} ★</button>`).join("")}</div>
     </div>
     <div class="qf-sec">
       <label>2. Tech level</label>
       <div class="chip-row">${["Beginner","Moderate","Tech-Savvy"].map(v => `<button type="button" class="chip ${qf.tech===v?"selected":""}" onclick="qf.tech='${v}';this.parentElement.querySelectorAll('.chip').forEach(b=>b.classList.remove('selected'));this.classList.add('selected')">${v}</button>`).join("")}</div>
     </div>
     <div class="qf-sec">
       <label>3. Quick scores (1–5)</label>
       <div class="qf-grid">
         <div><label>Clarity</label><select class="input" onchange="qf.clarity=this.value">${["5","4","3","2","1"].map(v=>`<option ${qf.clarity===v?"selected":""}>${v}</option>`).join("")}</select></div>
         <div><label>Speed</label><select class="input" onchange="qf.speed=this.value">${["5","4","3","2","1"].map(v=>`<option ${qf.speed===v?"selected":""}>${v}</option>`).join("")}</select></div>
         <div><label>Privacy</label><select class="input" onchange="qf.privacy=this.value">${["5","4","3","2","1"].map(v=>`<option ${qf.privacy===v?"selected":""}>${v}</option>`).join("")}</select></div>
       </div>
     </div>
     <div class="qf-sec mb-0">
       <label>4. Any issues left?</label>
       <div class="chip-row">${QF_ISSUES.map((o,i)=>`<button type="button" class="chip ${i===0?"ok":"bad"} ${qf.issues.includes(o)?"selected":""}" onclick="toggleQf(${i},this)">${o}</button>`).join("")}</div>
       <input id="qfO" class="input mt-2 ${qf.issues.includes("Other")?"":"hidden"}" placeholder="Short note..." value="${esc(qf.other)}" oninput="qf.other=this.value">
     </div>`,
    `<button class="btn btn-secondary btn-sm" onclick="copyQf()">Copy</button>
     <button class="btn btn-success" onclick="sendQf()">Send on WhatsApp</button>`
  );
}
function toggleQf(i, btn) {
  const o = QF_ISSUES[i];
  if (i === 0) qf.issues = qf.issues.includes(o) ? [] : [o];
  else {
    qf.issues = qf.issues.filter(x => x !== QF_ISSUES[0]);
    qf.issues = qf.issues.includes(o) ? qf.issues.filter(x => x !== o) : [...qf.issues, o];
  }
  btn.parentElement.querySelectorAll(".chip").forEach((b,idx) => b.classList.toggle("selected", qf.issues.includes(QF_ISSUES[idx])));
  const oe = document.getElementById("qfO"); if (oe) oe.classList.toggle("hidden", !qf.issues.includes("Other"));
}
function qfText() {
  const dev = window.innerWidth <= 768 ? "Phone" : "Laptop";
  const iss = qf.issues.map(x => x==="Other" && qf.other.trim() ? `Other: ${qf.other.trim()}` : x);
  return `AttendEase v2 Review\nDevice: ${dev} | Tech: ${qf.tech}\nEase: ${qf.rating}/5 | Clarity: ${qf.clarity}/5 | Speed: ${qf.speed}/5 | Privacy: ${qf.privacy}/5\nIssues: ${iss.length ? iss.join(", ") : "None"}`;
}
function sendQf() {
  if (!qf.rating) { toast("Tap a star rating first.", "warn"); return; }
  window.open(`https://wa.me/?text=${encodeURIComponent(qfText())}`, "_blank", "noopener");
  closeModal(); toast("Opening WhatsApp...", "ok");
}
function copyQf() {
  if (!qf.rating) { toast("Tap a star rating first.", "warn"); return; }
  navigator.clipboard?.writeText(qfText()).then(() => toast("Copied!", "ok"));
}

/* ---------- TEST RECORDER ---------- */
function toggleRecorder() {
  const open = document.getElementById("recDrawer").classList.toggle("open");
  document.body.classList.toggle("recorder-open", open);
}
function startT(i) {
  if (rec.active !== null) stopT("Pass");
  rec.active = i; rec.start = Date.now(); rec.items[i].st = "Running";
  switchRole(TASKS[i].role);
  clearInterval(recTick); recTick = setInterval(renderRec, 250); renderRec();
}
function stopT(st) {
  const i = rec.active; if (i === null) return;
  rec.items[i].sec = Math.round((rec.items[i].sec + (Date.now()-rec.start)/1000)*10)/10;
  rec.items[i].st = st; rec.active = null; rec.start = null;
  clearInterval(recTick); saveRec(); renderRec();
}
function renderRec() {
  const el = document.getElementById("recBody"); if (!el) return;
  document.getElementById("recBtn")?.classList.toggle("rec-on", rec.active !== null);
  el.innerHTML = `
    <div class="form-grid" style="margin-bottom:8px">
      <div><label style="font-size:11px">ID</label><input class="input" value="${esc(rec.p)}" onchange="rec.p=this.value;saveRec()"></div>
      <div><label style="font-size:11px">Tech</label><select class="input" onchange="rec.level=this.value;saveRec()">${["Low","Moderate","High"].map(l=>`<option ${rec.level===l?"selected":""}>${l}</option>`).join("")}</select></div>
    </div>
    ${TASKS.map((t,i) => {
      const r = rec.items[i], on = rec.active === i;
      const sec = on ? r.sec + (Date.now()-rec.start)/1000 : r.sec;
      return `<div class="t-card ${on?"on":""}">
        <div class="flex justify-between"><strong>${t.id} (${t.role})</strong><span class="tabular"><strong>${sec.toFixed(1)}s</strong></span></div>
        <div class="text-muted" style="margin:3px 0 6px">${t.text}</div>
        <div class="flex gap-2" style="flex-wrap:wrap">
          ${on ? `<button class="btn btn-success btn-sm" onclick="stopT('Pass')">Pass</button><button class="btn btn-danger btn-sm" onclick="stopT('Fail')">Fail</button>`
               : `<button class="btn btn-primary btn-sm" onclick="startT(${i})">Start</button>`}
          <button class="btn btn-secondary btn-sm" onclick="rec.items[${i}].err++;saveRec();renderRec()">+1 Err (${r.err})</button>
          <span class="badge b-muted">${r.st}</span>
        </div>
      </div>`;
    }).join("")}
    <div class="flex gap-2 mt-2">
      <button class="btn btn-primary btn-sm" onclick="navigator.clipboard?.writeText(rec.p+' ('+rec.level+'):\\n'+rec.items.map(x=>x.id+' '+x.st+' '+x.sec+'s err='+x.err).join('\\n')).then(()=>toast('Copied!','ok'))">Copy</button>
      <button class="btn btn-secondary btn-sm" onclick="clearInterval(recTick);rec={p:'P2',level:'Moderate',active:null,start:null,items:TASKS.map(t=>({id:t.id,sec:0,err:0,st:'Idle',note:''})),sat:0};saveRec();renderRec()">Reset</button>
    </div>`;
}

document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

// Query deep-link boot (?role=teacher&page=mark)
(function boot() {
  try {
    const q = new URLSearchParams(window.location.search);
    const r = q.get("role"), p = q.get("page");
    if (r && ["student","teacher","admin"].includes(r)) {
      role = r;
      document.querySelectorAll(".role-btn").forEach(b => b.classList.toggle("active", b.dataset.role === r));
    }
    if (p && TITLES[p]?.[role]) page = p;
    if (q.get("pill")) filterState.pill = q.get("pill");
  } catch (e) {}
  render();
})();
