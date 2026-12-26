export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.kiazzen.edumate";
export const STUDIO_URL = ""; // paste the Kiazzen Studio page here when it is live

type ProjectLink = {
  label: string;
  url: string;
  state?: "live" | "soon";
};

export type GalleryImage = {
  type?: "image";
  matte?: string;
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
};

type Rect = { x: number; y: number; w: number; h: number };
export type GalleryPhoneVideo = {
  type: "phone-video";
  alt: string;
  board: { src: string; width: number; height: number };
  frame: Rect & { src: string };
  screen: Rect & { r: number };
  video: { webm: string; mp4: string };
};

export type Project = {
  title: string;
  slug: string;
  year: string;
  category: "Application" | "Website" | "Projects";
  role?: string;
  stack: string[];
  cover: string;
  coverAlt?: string;
  poster?: string; // Supply the still image for a video cover.
  aspect?: string;
  links: ProjectLink[];
  description: string;
  meta?: { label: string; value: string }[];
  sections?: { label: string; body: string }[];
  gallery?: (GalleryImage | GalleryPhoneVideo)[];
};

// Intrinsic dimensions for the overlay, independent of work-card cropping.
export const coverDimensions: Record<string, { width: number; height: number }> = {
  "/projects/edumate.webp": { width: 2048, height: 1536 },
  "/projects/portfolio.webp": { width: 1440, height: 900 },
  "/projects/sayso-app.webp": { width: 1449, height: 1085 },
  "/work-2.webp": { width: 800, height: 600 },
  "/work-3.webp": { width: 800, height: 600 },
};

// Replace each example with a real project. Use a unique slug.
// Mobile uses aspect. Desktop artwork always uses a 16:10 frame.
export const projects: Project[] = [
  {
    title: "EduMate",
    slug: "edumate",
    year: "2025",
    category: "Application",
    role: "Designed and built solo",
    stack: ["Flutter", "Node.js", "MongoDB", "Firebase", "Mapbox"],
    meta: [
      { label: "Year", value: "2025" },
      { label: "Studio", value: "Kiazzen Studio" },
      { label: "Platforms", value: "Android, iOS" },
      { label: "Stack", value: "Flutter, Node.js, MongoDB, Firebase, Mapbox" },
    ],
    sections: [
      {
        label: "Challenge",
        body: "Timetables arrive in fragments, attendance sits in the university's SAP portal, and assignments live in Google Classroom. The challenge was to bring all of it into one fast, dependable app that keeps working offline and keeps students signed in without friction.",
      },
      {
        label: "Solution",
        body: "SAPSync pulls live attendance from the portal, and KAYA Sync crowdsources verified section and elective timetables: when any student syncs, the backend validates the update in MongoDB and shares it with everyone in that section. A local sqflite cache keeps the app usable offline, and silent JWT token rotation , with handling for Android backup and reinstall, keeps students signed in. The interface is dark-mode-first and built in Flutter, with Classroom assignments, a Mapbox campus map, a faculty directory with student reviews, and a CGPA calculator.",
      },
    ],
    cover: "/projects/edumate.webp",
    coverAlt: "EduMate project mockup",
    aspect: "4/3",
    links: [
      { label: "Google Play", state: "live", url: PLAY_STORE_URL },
      { label: "App Store", state: "soon", url: "" },
      { label: "Website", state: "soon", url: STUDIO_URL },
    ],
    description: "EduMate is a campus companion app for KIIT University students, bringing the timetable, live attendance, Google Classroom assignments, a campus map and a faculty directory into one fast, dark-mode-first app. Designed and built solo with Flutter on a Node.js and MongoDB backend, and published under Kiazzen Studio.",
    gallery: [
      {
        type: "phone-video",
        alt: "EduMate app running on an iPhone",
        board: { src: "/projects/edumate/board.webp", width: 2400, height: 1800 },
        frame: { src: "/projects/edumate/frame.webp", x: 743.478, y: 300.652, w: 1250.217, h: 1499.348 },
        screen: { x: 912.391, y: 326.087, w: 556.957, h: 1191.522, r: 77.006 },
        video: { webm: "/projects/edumate/screen.webm", mp4: "/projects/edumate/screen.mp4" },
      },
      {
        src: "/projects/edumate/editorial-classroom.webp",
        alt: "A person in a blue jacket showing EduMate’s Google Classroom screen on a phone",
        width: 2048, height: 1536,
      },
      {
        src: "/projects/edumate/home-timesheet-classroom.webp",
        alt: "EduMate home dashboard, weekly timesheet and Google Classroom",
        width: 2084, height: 1170,
      },
      {
        src: "/projects/edumate/timesheet-refined.webp",
        alt: "A hand holding a phone showing EduMate’s Wednesday timetable beside a blue notebook",
        width: 1800, height: 1348,
      },
      {
        src: "/projects/edumate/attendance-in-hand.webp",
        alt: "Hands holding a phone showing EduMate’s class schedule and attendance chart",
        width: 1600, height: 900, matte: "#eeeeee",
      },
    ],
  },
  {
    title: "SaySo App",
    slug: "sayso-app",
    year: "2026",
    category: "Application",
    role: "Full-stack engineering",
    stack: ["Flutter", "Go", "PostgreSQL", "WebSockets"],
    cover: "/projects/sayso-app.webp",
    coverAlt: "A woman in blue sunglasses holding a phone with the SaySo logo",
    aspect: "4/3",
    links: [],
    description: "SaySo is a real-time chat app built with Flutter and a Go backend.",
  },
  {
    title: "Form Study",
    slug: "form-study",
    year: "2026",
    category: "Projects",
    role: "Graphics engineering",
    stack: ["Three.js", "WebGL"],
    cover: "/work-2.webp",
    aspect: "1",
    links: [
      { label: "Live project", url: "https://example.com/" },
      { label: "GitHub", url: "https://github.com/" },
    ],
    description: "A series of studies in light, geometry, and interaction.",
  },
  {
    title: "Field Notes",
    slug: "field-notes",
    year: "2026",
    category: "Projects",
    role: "Design engineering",
    stack: ["React", "Vite"],
    cover: "/work-3.webp",
    aspect: "3/4",
    links: [
      { label: "Live project", url: "https://example.com/" },
      { label: "GitHub", url: "https://github.com/" },
    ],
    description: "A quiet place to collect observations and ideas.",
  },
];

const portfolioStack = ["React", "TypeScript", "Three.js", "GSAP", "Lenis"];

// The homepage features selected projects. The full archive can grow independently.
export const allProjects: Project[] = [
  ...projects.slice(0, 3),
  {
    title: "Kiazzen Studio",
    slug: "kiazzen-studio",
    year: "2026",
    category: "Website",
    stack: [],
    cover: "/work-0.webp",
    links: [],
    description: "",
  },
  ...projects.slice(3),
  {
    title: "Personal Portfolio",
    slug: "portfolio",
    year: "2026",
    category: "Website",
    role: "Design and development",
    stack: portfolioStack,
    meta: [
      { label: "Year", value: "2026" },
      { label: "Role", value: "Design and development" },
      { label: "Stack", value: portfolioStack.join(", ") },
    ],
    cover: "/projects/portfolio.webp",
    coverAlt: "Mirza Akash Kabir’s portfolio homepage against a blue sky with clouds",
    links: [{ label: "Visit the homepage", url: "/" }],
    description: "I built this site for two kinds of visits. If you have a minute, All Work puts every project in one list. If you have a little longer, the homepage takes you from a clear blue sky, through a garden of type, to a sunset.",
    sections: [
      {
        label: "Motion",
        body: "I used the letters in Selected Projects as a trellis. Vines weave in and out of the type as you scroll. Pause there for a few seconds and you’ll see the butterflies settle on the letters and fold their wings.",
      },
      {
        label: "On mobile",
        body: "A phone’s address bar can change the height of the page halfway through a swipe. I keep the scene height steady while the bar moves, then measure it again when you rotate the phone. That keeps the lettering and artwork in place.",
      },
      {
        label: "Details",
        body: "On the About page, I turned the tools I use into a sheet of stickers. You can peel them off, drag them around, or switch to a plain text list. On desktop, even the cursor changes expression when you pick one up.",
      },
    ],
    gallery: [
      {
        src: "/projects/portfolio/intro.webp",
        alt: "The Hello introduction in white type above a bank of clouds",
        width: 1440, height: 900,
      },
      {
        src: "/projects/portfolio/garden.webp",
        alt: "Flowering vines and butterflies weaving through the Selected Projects heading",
        width: 1440, height: 900,
      },
      {
        src: "/projects/portfolio/tools.webp",
        alt: "Draggable programming language and framework stickers around the Tech stack heading",
        width: 1440, height: 900,
      },
      {
        src: "/projects/portfolio/contact.webp",
        alt: "Contact links and résumé download against a pink and purple sunset",
        width: 1440, height: 900,
      },
    ],
  },
  {
    title: "Pluck",
    slug: "pluck",
    year: "2026",
    category: "Application",
    stack: [],
    cover: "/work-1.webp",
    links: [],
    description: "",
  },
];

export const projectAliases: Record<string, string> = { index: "sayso-app" };
