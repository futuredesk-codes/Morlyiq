// DUMMY DATA — placeholder vacancies for design review only.
// Replace with real openings (or fetch them from the backend) before this page is linked publicly.

export const jobs = [
  {
    id: "senior-full-stack-engineer",
    title: "Senior Full-Stack Engineer",
    department: "Engineering",
    location: "Remote",
    type: "Full-time",
    experience: "5+ years",
    posted: "2 days ago",
    summary: "Build the eligibility, claims and remittance workflows that dental teams rely on every day.",
    responsibilities: [
      "Design and ship features across our React front end and Node.js / MongoDB services.",
      "Integrate clearinghouse and payment APIs with careful error handling and audit trails.",
      "Review code, improve test coverage and keep production healthy.",
    ],
    requirements: [
      "5+ years building production web applications with JavaScript or TypeScript.",
      "Experience with Node.js, React and a document or relational database.",
      "Comfortable owning a feature from idea to release.",
    ],
  },
  {
    id: "frontend-engineer",
    title: "Frontend Engineer",
    department: "Engineering",
    location: "Hybrid",
    type: "Full-time",
    experience: "2–4 years",
    posted: "4 days ago",
    summary: "Craft fast, accessible interfaces for the Client Panel and Admin Console.",
    responsibilities: [
      "Turn product designs into polished, responsive React components.",
      "Improve performance, accessibility and the shared component library.",
      "Work closely with design and backend engineers on role-aware workflows.",
    ],
    requirements: [
      "2+ years with React and modern CSS.",
      "An eye for detail and a habit of testing across screen sizes.",
      "Familiarity with state management such as Redux Toolkit.",
    ],
  },
  {
    id: "product-designer",
    title: "Product Designer",
    department: "Product & Design",
    location: "Remote",
    type: "Full-time",
    experience: "3+ years",
    posted: "1 week ago",
    summary: "Make complex insurance data feel clear, calm and easy to act on.",
    responsibilities: [
      "Own design for key flows such as eligibility results and claim review.",
      "Create wireframes, prototypes and production-ready UI specs.",
      "Run quick research sessions with dental practice staff.",
    ],
    requirements: [
      "3+ years designing web products, ideally B2B or healthcare.",
      "A portfolio that shows clear thinking and strong visual craft.",
      "Comfort working in Figma and alongside engineers.",
    ],
  },
  {
    id: "customer-success-specialist",
    title: "Customer Success Specialist",
    department: "Customer Success",
    location: "Hybrid",
    type: "Full-time",
    experience: "1–3 years",
    posted: "1 week ago",
    summary: "Guide new dental practices through onboarding and help them get the most from MorlyIQ.",
    responsibilities: [
      "Walk new clinics through setup, roles and insurance connections.",
      "Answer questions, triage support tickets and share feedback with the product team.",
      "Create help content that makes customers self-sufficient.",
    ],
    requirements: [
      "1+ years in customer support, success or account management.",
      "Clear written and spoken communication.",
      "Experience in dental or healthcare billing is a plus.",
    ],
  },
  {
    id: "dental-billing-analyst",
    title: "Dental Billing Analyst",
    department: "Customer Success",
    location: "Remote",
    type: "Contract",
    experience: "3+ years",
    posted: "2 weeks ago",
    summary: "Bring real-world billing knowledge to our claims and remittance workflows.",
    responsibilities: [
      "Review claim validation rules and payer behaviour with our team.",
      "Test new claims and ERA features against realistic scenarios.",
      "Advise on terminology, codes and edge cases.",
    ],
    requirements: [
      "3+ years in dental insurance billing or revenue cycle work.",
      "Working knowledge of CDT codes, eligibility and claim submission.",
      "Detail-oriented and comfortable documenting findings.",
    ],
  },
  {
    id: "marketing-associate",
    title: "Marketing Associate",
    department: "Sales & Marketing",
    location: "Remote",
    type: "Internship",
    experience: "0–1 years",
    posted: "3 weeks ago",
    summary: "Help tell the MorlyIQ story to dental practices through content and campaigns.",
    responsibilities: [
      "Write blog posts, social updates and email campaigns.",
      "Support webinars, demo outreach and lead follow-up.",
      "Track what works and suggest improvements.",
    ],
    requirements: [
      "Strong writing skills and curiosity about healthcare software.",
      "Comfort with basic analytics and social platforms.",
      "Eager to learn in a fast-moving team.",
    ],
  },
];

export const departments = ["All", ...new Set(jobs.map((job) => job.department))];

export const perks = [
  ["hospital", "Meaningful product", "Your work helps dental teams spend less time on insurance paperwork and more on patients."],
  ["clock", "Flexible schedule", "Focus on outcomes. We support flexible hours and remote-friendly collaboration."],
  ["chart", "Room to grow", "Own real features early, learn from experienced teammates and grow your scope."],
  ["users", "Small, close team", "Work directly with product, design and engineering, with short feedback loops."],
  ["lifeBuoy", "Wellbeing first", "Time off, sensible workloads and a culture that respects your downtime."],
  ["billing", "Fair compensation", "Competitive pay and benefits, reviewed regularly as the company grows."],
];

export const experienceOptions = ["0–1 years", "1–3 years", "3–5 years", "5+ years"];
