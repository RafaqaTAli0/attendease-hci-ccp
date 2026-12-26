/* AttendEase — Realistic Seed Data for CSC-301 HCI CCP Prototype (v1.0)
 * Note: All student records, courses, and requests are illustrative demo data.
 */

const SEED_DATA = {
  meta: {
    institution: "UET Lahore — Dept. of Computer Science (New Campus)",
    semester: "Fall 2026",
    today: "2026-12-26",
    minAttendanceThreshold: 75,
    editLockHours: 48,
    prototypeVersion: "v1.0 (Initial)"
  },

  users: {
    student: {
      id: "2023-CS-412",
      name: "Ayesha Tariq",
      role: "student",
      roleLabel: "Student",
      program: "B.Sc. Computer Science — Semester 5",
      email: "ayesha.tariq@uet.edu.pk",
      initials: "AT"
    },
    teacher: {
      id: "FAC-108",
      name: "Dr. Kamran Malik",
      role: "teacher",
      roleLabel: "Teacher",
      department: "Computer Science",
      email: "kamran.malik@uet.edu.pk",
      initials: "KM"
    },
    admin: {
      id: "ADM-003",
      name: "Ms. Sadia Nadeem",
      role: "admin",
      roleLabel: "Administrator",
      department: "Academic Affairs",
      email: "sadia.nadeem@uet.edu.pk",
      initials: "SN"
    }
  },

  courses: [
    {
      code: "CSC-301",
      name: "Introduction to Human Computer Interaction",
      section: "A",
      creditHours: 3,
      instructorId: "FAC-108",
      instructorName: "Dr. Kamran Malik",
      schedule: "Mon / Wed 10:00 AM",
      room: "CS-204"
    },
    {
      code: "CSC-214",
      name: "Data Structures & Algorithms",
      section: "B",
      creditHours: 4,
      instructorId: "FAC-108",
      instructorName: "Dr. Kamran Malik",
      schedule: "Tue / Thu 08:30 AM",
      room: "CS-102"
    },
    {
      code: "CSC-308",
      name: "Software Engineering",
      section: "A",
      creditHours: 3,
      instructorId: "FAC-115",
      instructorName: "Engr. Bilal Qureshi",
      schedule: "Wed / Fri 11:30 AM",
      room: "CS-301"
    },
    {
      code: "CSC-312",
      name: "Operating Systems",
      section: "A",
      creditHours: 3,
      instructorId: "FAC-121",
      instructorName: "Dr. Hina Shahzad",
      schedule: "Mon / Thu 02:00 PM",
      room: "CS-208"
    }
  ],

  students: [
    { id: "2023-CS-401", name: "Hamza Siddiqui", section: "A", email: "hamza.s@uet.edu.pk" },
    { id: "2023-CS-402", name: "Fatima Zahra", section: "A", email: "fatima.z@uet.edu.pk" },
    { id: "2023-CS-403", name: "Usman Raza", section: "A", email: "usman.r@uet.edu.pk" },
    { id: "2023-CS-404", name: "Mahnoor Ahmed", section: "A", email: "mahnoor.a@uet.edu.pk" },
    { id: "2023-CS-405", name: "Ali Hassan", section: "A", email: "ali.h@uet.edu.pk" },
    { id: "2023-CS-406", name: "Zainab Noor", section: "A", email: "zainab.n@uet.edu.pk" },
    { id: "2023-CS-407", name: "Bilal Arshad", section: "A", email: "bilal.a@uet.edu.pk" },
    { id: "2023-CS-408", name: "Hira Naveed", section: "A", email: "hira.n@uet.edu.pk" },
    { id: "2023-CS-409", name: "Saad Mahmood", section: "A", email: "saad.m@uet.edu.pk" },
    { id: "2023-CS-410", name: "Maryam Khalid", section: "A", email: "maryam.k@uet.edu.pk" },
    { id: "2023-CS-411", name: "Zeeshan Akbar", section: "A", email: "zeeshan.a@uet.edu.pk" },
    { id: "2023-CS-412", name: "Ayesha Tariq", section: "A", email: "ayesha.tariq@uet.edu.pk" },
    { id: "2023-CS-413", name: "Danish Iqbal", section: "A", email: "danish.i@uet.edu.pk" },
    { id: "2023-CS-414", name: "Sana Yousaf", section: "A", email: "sana.y@uet.edu.pk" },
    { id: "2023-CS-415", name: "Talha Farooq", section: "A", email: "talha.f@uet.edu.pk" },
    { id: "2023-CS-416", name: "Nimra Sheikh", section: "A", email: "nimra.s@uet.edu.pk" }
  ],

  sessions: buildInitialSessions(),

  correctionRequests: [
    {
      id: "REQ-2041",
      studentId: "2023-CS-412",
      studentName: "Ayesha Tariq",
      courseCode: "CSC-301",
      date: "2026-12-16",
      currentStatus: "Absent",
      requestedStatus: "Present",
      reason: "Attended lecture in CS-204; stepped out briefly during roll call for lab printer pickup. Signed attendance slip submitted to TA.",
      evidence: "signed_slip_dec16.pdf",
      submittedAt: "2026-12-18 11:20",
      status: "Pending",
      escalated: false,
      reviewerNote: "",
      reviewedBy: ""
    },
    {
      id: "REQ-2038",
      studentId: "2023-CS-405",
      studentName: "Ali Hassan",
      courseCode: "CSC-301",
      date: "2026-12-09",
      currentStatus: "Absent",
      requestedStatus: "Late",
      reason: "Session is locked (>48h). University shuttle breakdown delayed arrival by 12 minutes; transport notice attached.",
      evidence: "shuttle_delay_notice.jpg",
      submittedAt: "2026-12-12 09:05",
      status: "Escalated",
      escalated: true,
      reviewerNote: "Awaiting Admin override for locked session.",
      reviewedBy: "Dr. Kamran Malik"
    },
    {
      id: "REQ-2035",
      studentId: "2023-CS-412",
      studentName: "Ayesha Tariq",
      courseCode: "CSC-214",
      date: "2026-12-08",
      currentStatus: "Absent",
      requestedStatus: "Present",
      reason: "Participated in linked-list lab quiz on the same day; marked absent by mistake.",
      evidence: "quiz_sheet_scan.png",
      submittedAt: "2026-12-09 14:10",
      status: "Approved",
      escalated: false,
      reviewerNote: "Verified against quiz submission sheet.",
      reviewedBy: "Dr. Kamran Malik"
    },
    {
      id: "REQ-2032",
      studentId: "2023-CS-407",
      studentName: "Bilal Arshad",
      courseCode: "CSC-308",
      date: "2026-12-04",
      currentStatus: "Absent",
      requestedStatus: "Present",
      reason: "Was present in campus cafeteria during class time.",
      evidence: "",
      submittedAt: "2026-12-05 16:40",
      status: "Rejected",
      escalated: false,
      reviewerNote: "No classroom attendance proof provided.",
      reviewedBy: "Engr. Bilal Qureshi"
    },
    {
      id: "REQ-2043",
      studentId: "2023-CS-411",
      studentName: "Zeeshan Akbar",
      courseCode: "CSC-214",
      date: "2026-12-22",
      currentStatus: "Absent",
      requestedStatus: "Present",
      reason: "Represented CS department at inter-university hackathon; official duty leave letter issued.",
      evidence: "duty_leave_hackathon.pdf",
      submittedAt: "2026-12-23 10:15",
      status: "Pending",
      escalated: false,
      reviewerNote: "",
      reviewedBy: ""
    }
  ],

  auditLogs: [
    {
      id: "LOG-901",
      timestamp: "2026-12-24 10:52",
      actor: "Dr. Kamran Malik (Teacher)",
      action: "MARKED_SESSION",
      target: "CSC-301 • 2026-12-24",
      details: "Saved 16 student records (13 P, 2 A, 1 L)."
    },
    {
      id: "LOG-900",
      timestamp: "2026-12-12 09:30",
      actor: "Dr. Kamran Malik (Teacher)",
      action: "ESCALATED_REQUEST",
      target: "REQ-2038 • 2023-CS-405",
      details: "Escalated locked session (2026-12-09) Absent -> Late to Admin."
    },
    {
      id: "LOG-899",
      timestamp: "2026-12-10 11:05",
      actor: "Dr. Kamran Malik (Teacher)",
      action: "APPROVED_CORRECTION",
      target: "REQ-2035 • 2023-CS-412",
      details: "Updated CSC-214 (2026-12-08) Absent -> Present after verifying quiz sheet."
    },
    {
      id: "LOG-898",
      timestamp: "2026-12-06 09:14",
      actor: "Engr. Bilal Qureshi (Teacher)",
      action: "REJECTED_CORRECTION",
      target: "REQ-2032 • 2023-CS-407",
      details: "Rejected CSC-308 (2026-12-04): No proof provided."
    },
    {
      id: "LOG-897",
      timestamp: "2026-12-01 08:00",
      actor: "Ms. Sadia Nadeem (Admin)",
      action: "POLICY_UPDATE",
      target: "System Settings",
      details: "Confirmed 75% eligibility threshold and 48h teacher edit lock."
    }
  ]
};

function buildInitialSessions() {
  const sessionDates = {
    "CSC-301": [
      "2026-11-30", "2026-12-02", "2026-12-07", "2026-12-09",
      "2026-12-14", "2026-12-16", "2026-12-21", "2026-12-23", "2026-12-24"
    ],
    "CSC-214": [
      "2026-12-01", "2026-12-03", "2026-12-08", "2026-12-10",
      "2026-12-15", "2026-12-17", "2026-12-22", "2026-12-24"
    ],
    "CSC-308": [
      "2026-12-02", "2026-12-04", "2026-12-09", "2026-12-11",
      "2026-12-16", "2026-12-18", "2026-12-23", "2026-12-25"
    ],
    "CSC-312": [
      "2026-11-30", "2026-12-03", "2026-12-07", "2026-12-10",
      "2026-12-14", "2026-12-17", "2026-12-21", "2026-12-24"
    ]
  };

  const topics = {
    "CSC-301": [
      "UCD & Design Thinking", "Mental Models & Affordances", "Nielsen's 10 Heuristics",
      "Cognitive Load & Fitts's Law", "Wireframing & Prototyping", "Usability Testing Methods",
      "Accessibility & WCAG", "SUS & Quantitative Metrics", "Heuristic Evaluation Workshop"
    ],
    "CSC-214": [
      "Stacks & Queues", "Linked Lists Lab", "Binary Trees", "BST Operations",
      "AVL Rotations", "Heaps & Priority Queues", "Graph BFS/DFS", "Shortest Paths"
    ],
    "CSC-308": [
      "SDLC & Agile", "Requirements Elicitation", "Use Case Modeling", "Architecture Patterns",
      "Design Principles", "Testing Strategies", "CI/CD Basics", "Maintenance & Metrics"
    ],
    "CSC-312": [
      "Process Management", "CPU Scheduling", "Thread Sync", "Mutex & Semaphores",
      "Deadlock Avoidance", "Memory Paging", "Virtual Memory", "File Systems"
    ]
  };

  const studentIds = [
    "2023-CS-401","2023-CS-402","2023-CS-403","2023-CS-404",
    "2023-CS-405","2023-CS-406","2023-CS-407","2023-CS-408",
    "2023-CS-409","2023-CS-410","2023-CS-411","2023-CS-412",
    "2023-CS-413","2023-CS-414","2023-CS-415","2023-CS-416"
  ];

  // Specific realistic attendance patterns (ensures some students are <75% At Risk!)
  const absentOverrides = {
    "2023-CS-405": { "CSC-301": [1, 3, 5, 7], "CSC-214": [0, 2, 5], "CSC-308": [1, 4], "CSC-312": [0, 3, 6] },
    "2023-CS-407": { "CSC-301": [2, 4, 6], "CSC-214": [1, 3, 4, 6], "CSC-308": [1, 3, 5], "CSC-312": [2, 5] },
    "2023-CS-411": { "CSC-301": [0, 4, 8], "CSC-214": [2, 6, 7], "CSC-308": [0, 6], "CSC-312": [1, 4, 7] },
    "2023-CS-412": { "CSC-301": [5, 7], "CSC-214": [], "CSC-308": [1, 3, 6], "CSC-312": [4] }, // Ayesha: CSC-308 is 62.5% At Risk!
    "2023-CS-413": { "CSC-301": [3, 6, 8], "CSC-214": [1, 5], "CSC-308": [2, 4, 7], "CSC-312": [0, 2, 5] },
    "2023-CS-415": { "CSC-301": [1], "CSC-214": [0, 4], "CSC-308": [3], "CSC-312": [1, 6] },
    "2023-CS-403": { "CSC-301": [4], "CSC-214": [3], "CSC-308": [5], "CSC-312": [2] },
    "2023-CS-409": { "CSC-301": [2, 7], "CSC-214": [6], "CSC-308": [0], "CSC-312": [3] }
  };

  const lateOverrides = {
    "2023-CS-412": { "CSC-301": [2], "CSC-214": [4], "CSC-308": [], "CSC-312": [6] },
    "2023-CS-402": { "CSC-301": [6], "CSC-214": [1] },
    "2023-CS-408": { "CSC-301": [8], "CSC-308": [2] },
    "2023-CS-414": { "CSC-214": [5], "CSC-312": [0] },
    "2023-CS-416": { "CSC-301": [3] }
  };

  const sessions = [];
  let sid = 1001;

  for (const [courseCode, dates] of Object.entries(sessionDates)) {
    dates.forEach((date, idx) => {
      const records = {};
      studentIds.forEach(stId => {
        const abList = (absentOverrides[stId] && absentOverrides[stId][courseCode]) || [];
        const ltList = (lateOverrides[stId] && lateOverrides[stId][courseCode]) || [];
        if (abList.includes(idx)) records[stId] = "Absent";
        else if (ltList.includes(idx)) records[stId] = "Late";
        else records[stId] = "Present";
      });
      // Sessions older than Dec 24 are locked (>48h edit lock policy)
      const locked = date < "2026-12-24";
      sessions.push({
        id: `SES-${sid++}`,
        courseCode,
        date,
        topic: topics[courseCode][idx] || "Regular Lecture",
        locked,
        savedAt: `${date} 11:00`,
        markedBy: courseCode === "CSC-308" ? "Engr. Bilal Qureshi" : (courseCode === "CSC-312" ? "Dr. Hina Shahzad" : "Dr. Kamran Malik"),
        records
      });
    });
  }
  return sessions;
}
