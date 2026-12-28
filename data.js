/* AttendEase v2.0 — Demo Data (Attendance + Course Assessments/Results)
 * All names, roll numbers, marks, and requests are illustrative demo data.
 */

const SEED_DATA = {
  meta: {
    campus: "UET Lahore • CS New Campus",
    semester: "Fall 2026",
    today: "2026-12-28",
    minAttendanceThreshold: 75,
    editLockHours: 48,
    version: "v2.0"
  },

  users: {
    student: { id: "2023-CS-412", name: "Ayesha Tariq", role: "student", roleLabel: "Student", email: "ayesha.tariq@uet.edu.pk", initials: "AT" },
    teacher: { id: "FAC-108", name: "Dr. Kamran Malik", role: "teacher", roleLabel: "Teacher", email: "kamran.malik@uet.edu.pk", initials: "KM" },
    admin:   { id: "ADM-003", name: "Ms. Sadia Nadeem", role: "admin", roleLabel: "Admin", email: "sadia.nadeem@uet.edu.pk", initials: "SN" }
  },

  courses: [
    { code: "CSC-301", name: "Human Computer Interaction", section: "A", credits: 3, instructor: "Dr. Kamran Malik", room: "CS-204", schedule: "Mon/Wed 10:00" },
    { code: "CSC-214", name: "Data Structures & Algorithms", section: "B", credits: 4, instructor: "Dr. Kamran Malik", room: "CS-102", schedule: "Tue/Thu 08:30" },
    { code: "CSC-308", name: "Software Engineering", section: "A", credits: 3, instructor: "Engr. Bilal Qureshi", room: "CS-301", schedule: "Wed/Fri 11:30" },
    { code: "CSC-312", name: "Operating Systems", section: "A", credits: 3, instructor: "Dr. Hina Shahzad", room: "CS-208", schedule: "Mon/Thu 14:00" }
  ],

  students: [
    { id: "2023-CS-401", name: "Hamza Siddiqui" },
    { id: "2023-CS-402", name: "Fatima Zahra" },
    { id: "2023-CS-403", name: "Usman Raza" },
    { id: "2023-CS-404", name: "Mahnoor Ahmed" },
    { id: "2023-CS-405", name: "Ali Hassan" },
    { id: "2023-CS-406", name: "Zainab Noor" },
    { id: "2023-CS-407", name: "Bilal Arshad" },
    { id: "2023-CS-408", name: "Hira Naveed" },
    { id: "2023-CS-409", name: "Saad Mahmood" },
    { id: "2023-CS-410", name: "Maryam Khalid" },
    { id: "2023-CS-411", name: "Zeeshan Akbar" },
    { id: "2023-CS-412", name: "Ayesha Tariq" },
    { id: "2023-CS-413", name: "Danish Iqbal" },
    { id: "2023-CS-414", name: "Sana Yousaf" },
    { id: "2023-CS-415", name: "Talha Farooq" },
    { id: "2023-CS-416", name: "Nimra Sheikh" }
  ],

  sessions: buildInitialSessions(),
  assessments: buildInitialAssessments(),

  correctionRequests: [
    {
      id: "REQ-2041", studentId: "2023-CS-412", studentName: "Ayesha Tariq",
      courseCode: "CSC-301", date: "2026-12-16", currentStatus: "Absent", requestedStatus: "Present",
      reason: "Stepped out briefly for lab printer; signed slip given to TA.",
      evidence: "signed_slip_dec16.pdf", submittedAt: "2026-12-18", status: "Pending", reviewerNote: "", reviewedBy: ""
    },
    {
      id: "REQ-2038", studentId: "2023-CS-405", studentName: "Ali Hassan",
      courseCode: "CSC-301", date: "2026-12-09", currentStatus: "Absent", requestedStatus: "Late",
      reason: "Locked session (>48h). Shuttle delay notice attached.",
      evidence: "shuttle_notice.jpg", submittedAt: "2026-12-12", status: "Escalated", reviewerNote: "Needs Admin override.", reviewedBy: "Dr. Kamran Malik"
    },
    {
      id: "REQ-2043", studentId: "2023-CS-411", studentName: "Zeeshan Akbar",
      courseCode: "CSC-214", date: "2026-12-22", currentStatus: "Absent", requestedStatus: "Present",
      reason: "Inter-university hackathon duty leave attached.",
      evidence: "duty_leave.pdf", submittedAt: "2026-12-23", status: "Pending", reviewerNote: "", reviewedBy: ""
    },
    {
      id: "REQ-2035", studentId: "2023-CS-412", studentName: "Ayesha Tariq",
      courseCode: "CSC-214", date: "2026-12-08", currentStatus: "Absent", requestedStatus: "Present",
      reason: "Attended lab quiz same day; marked absent by mistake.",
      evidence: "quiz_scan.png", submittedAt: "2026-12-09", status: "Approved", reviewerNote: "Verified vs quiz sheet.", reviewedBy: "Dr. Kamran Malik"
    },
    {
      id: "REQ-2032", studentId: "2023-CS-407", studentName: "Bilal Arshad",
      courseCode: "CSC-308", date: "2026-12-04", currentStatus: "Absent", requestedStatus: "Present",
      reason: "Was in campus cafeteria during class.",
      evidence: "", submittedAt: "2026-12-05", status: "Rejected", reviewerNote: "No classroom proof.", reviewedBy: "Engr. Bilal Qureshi"
    }
  ],

  auditLogs: [
    { id: "LOG-902", timestamp: "2026-12-26 14:20", actor: "Dr. Kamran Malik", action: "RESULTS_UPLOADED", target: "CSC-301 • Midterm", details: "Published Midterm (25 marks) for 16 students." },
    { id: "LOG-901", timestamp: "2026-12-24 10:52", actor: "Dr. Kamran Malik", action: "MARKED_SESSION", target: "CSC-301 • 2026-12-24", details: "13 P, 2 A, 1 L saved." },
    { id: "LOG-900", timestamp: "2026-12-12 09:30", actor: "Dr. Kamran Malik", action: "ESCALATED_REQUEST", target: "REQ-2038", details: "Escalated locked session (2026-12-09) to Admin." },
    { id: "LOG-899", timestamp: "2026-12-10 11:05", actor: "Dr. Kamran Malik", action: "APPROVED_CORRECTION", target: "REQ-2035", details: "CSC-214 Dec 08: Absent -> Present." },
    { id: "LOG-898", timestamp: "2026-12-06 09:14", actor: "Engr. Bilal Qureshi", action: "REJECTED_CORRECTION", target: "REQ-2032", details: "No classroom proof provided." }
  ]
};

function buildInitialSessions() {
  const sessionDates = {
    "CSC-301": ["2026-11-30","2026-12-02","2026-12-07","2026-12-09","2026-12-14","2026-12-16","2026-12-21","2026-12-23","2026-12-27"],
    "CSC-214": ["2026-12-01","2026-12-03","2026-12-08","2026-12-10","2026-12-15","2026-12-17","2026-12-22","2026-12-27"],
    "CSC-308": ["2026-12-02","2026-12-04","2026-12-09","2026-12-11","2026-12-16","2026-12-18","2026-12-23","2026-12-25"],
    "CSC-312": ["2026-11-30","2026-12-03","2026-12-07","2026-12-10","2026-12-14","2026-12-17","2026-12-21","2026-12-24"]
  };
  const topics = {
    "CSC-301": ["UCD Basics","Mental Models","Nielsen Heuristics","Fitts & Hick Laws","Wireframing","Usability Testing","WCAG & Access","SUS Metrics","Heuristic Review"],
    "CSC-214": ["Stacks & Queues","Linked Lists","Binary Trees","BST Ops","AVL Trees","Heaps","Graph BFS/DFS","Shortest Paths"],
    "CSC-308": ["Agile & SDLC","Requirements","Use Cases","Architecture","Design Patterns","Testing","CI/CD","Metrics"],
    "CSC-312": ["Processes","CPU Scheduling","Thread Sync","Semaphores","Deadlocks","Paging","Virtual Mem","File Systems"]
  };
  const ids = Array.from({ length: 16 }, (_, i) => `2023-CS-${401 + i}`);
  const absent = {
    "2023-CS-405": { "CSC-301": [1,3,5,7], "CSC-214": [0,2,5], "CSC-308": [1,4], "CSC-312": [0,3,6] },
    "2023-CS-407": { "CSC-301": [2,4,6], "CSC-214": [1,3,4,6], "CSC-308": [1,3,5], "CSC-312": [2,5] },
    "2023-CS-411": { "CSC-301": [0,4,8], "CSC-214": [2,6,7], "CSC-308": [0,6], "CSC-312": [1,4,7] },
    "2023-CS-412": { "CSC-301": [5,7], "CSC-214": [], "CSC-308": [1,3,6], "CSC-312": [4] },
    "2023-CS-413": { "CSC-301": [3,6,8], "CSC-214": [1,5], "CSC-308": [2,4,7], "CSC-312": [0,2,5] },
    "2023-CS-415": { "CSC-301": [1], "CSC-214": [0,4], "CSC-308": [3], "CSC-312": [1,6] },
    "2023-CS-403": { "CSC-301": [4], "CSC-214": [3], "CSC-308": [5], "CSC-312": [2] },
    "2023-CS-409": { "CSC-301": [2,7], "CSC-214": [6], "CSC-308": [0], "CSC-312": [3] }
  };
  const late = {
    "2023-CS-412": { "CSC-301": [2], "CSC-214": [4], "CSC-308": [], "CSC-312": [6] },
    "2023-CS-402": { "CSC-301": [6], "CSC-214": [1] },
    "2023-CS-408": { "CSC-301": [8], "CSC-308": [2] }
  };
  const sessions = [];
  let n = 1001;
  for (const [code, dates] of Object.entries(sessionDates)) {
    dates.forEach((date, i) => {
      const records = {};
      ids.forEach(id => {
        if ((absent[id]?.[code] || []).includes(i)) records[id] = "Absent";
        else if ((late[id]?.[code] || []).includes(i)) records[id] = "Late";
        else records[id] = "Present";
      });
      sessions.push({
        id: `SES-${n++}`, courseCode: code, date,
        topic: topics[code][i] || "Lecture",
        locked: date < "2026-12-27",
        markedBy: code === "CSC-308" ? "Engr. Bilal Qureshi" : code === "CSC-312" ? "Dr. Hina Shahzad" : "Dr. Kamran Malik",
        records
      });
    });
  }
  return sessions;
}

function buildInitialAssessments() {
  const ids = Array.from({ length: 16 }, (_, i) => `2023-CS-${401 + i}`);
  function genMarks(max, seedOffset) {
    const out = {};
    ids.forEach((id, i) => {
      const frac = 0.58 + (((i * 7 + seedOffset * 13) % 41) / 100);
      out[id] = Math.min(max, Math.round(max * frac * 2) / 2);
    });
    return out;
  }
  const csc301Mid = genMarks(25, 3); csc301Mid["2023-CS-412"] = 21.5;
  const csc301Q1  = genMarks(10, 1); csc301Q1["2023-CS-412"] = 8.5;
  const csc301A1  = genMarks(15, 2); csc301A1["2023-CS-412"] = 13.5;
  const csc214Q1  = genMarks(10, 4); csc214Q1["2023-CS-412"] = 9;
  const csc214Mid = genMarks(25, 5); csc214Mid["2023-CS-412"] = 22;
  const csc308Mid = genMarks(25, 6); csc308Mid["2023-CS-412"] = 17.5;
  const csc312A1  = genMarks(15, 7); csc312A1["2023-CS-412"] = 12;

  return [
    { id: "ASM-101", courseCode: "CSC-301", title: "Quiz 1 — Heuristics", type: "Quiz", maxMarks: 10, weight: 10, date: "2026-12-07", status: "Published", marks: csc301Q1 },
    { id: "ASM-102", courseCode: "CSC-301", title: "Assignment 1 — Wireframes", type: "Assignment", maxMarks: 15, weight: 15, date: "2026-12-14", status: "Published", marks: csc301A1 },
    { id: "ASM-103", courseCode: "CSC-301", title: "Midterm Exam", type: "Midterm", maxMarks: 25, weight: 25, date: "2026-12-26", status: "Published", marks: csc301Mid },
    { id: "ASM-104", courseCode: "CSC-214", title: "Quiz 1 — Trees", type: "Quiz", maxMarks: 10, weight: 10, date: "2026-12-10", status: "Published", marks: csc214Q1 },
    { id: "ASM-105", courseCode: "CSC-214", title: "Midterm Exam", type: "Midterm", maxMarks: 25, weight: 25, date: "2026-12-24", status: "Draft", marks: csc214Mid },
    { id: "ASM-106", courseCode: "CSC-308", title: "Midterm Exam", type: "Midterm", maxMarks: 25, weight: 25, date: "2026-12-20", status: "Published", marks: csc308Mid },
    { id: "ASM-107", courseCode: "CSC-312", title: "Assignment 1 — Scheduling", type: "Assignment", maxMarks: 15, weight: 15, date: "2026-12-18", status: "Published", marks: csc312A1 }
  ];
}
