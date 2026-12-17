import type { WorkSize } from "../lib/workLayout";

export const PLAY_STORE_URL = ""; // paste the Play Store link here
export const STUDIO_URL = ""; // paste the Kiazzen Studio page here when it is live

if (import.meta.env.DEV && !PLAY_STORE_URL.trim()) {
  console.info("EduMate: paste the Google Play URL into PLAY_STORE_URL in projects.ts.");
}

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
  role: string;
  stack: string[];
  cover: string;
  coverAlt?: string;
  poster?: string; // Supply the still image for a video cover.
  aspect?: string;
  size?: WorkSize;
  links: ProjectLink[];
  description: string;
  meta?: { label: string; value: string }[];
  sections?: { label: string; body: string }[];
  gallery?: (GalleryImage | GalleryPhoneVideo)[];
};

// Intrinsic dimensions for the overlay, independent of work-card cropping.
export const coverDimensions: Record<string, { width: number; height: number }> = {
  "/projects/edumate.webp": { width: 2048, height: 1536 },
  "/work-1.webp": { width: 800, height: 600 },
  "/work-2.webp": { width: 800, height: 600 },
  "/work-3.webp": { width: 800, height: 600 },
};

// Replace each example with a real project. Use a unique slug.
// Mobile uses aspect. Desktop cycles presets unless size is L, M, T, S, C43 or C11.
export const projects: Project[] = [
  {
    title: "EduMate",
    slug: "edumate",
    year: "2026",
    role: "Designed and built solo",
    stack: ["Flutter", "Node.js", "MongoDB", "Firebase", "Mapbox"],
    meta: [
      { label: "Year", value: "2026" },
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
    size: "M",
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
    title: "Index",
    slug: "index",
    year: "2026",
    role: "Full-stack engineering",
    stack: ["Node.js", "PostgreSQL"],
    cover: "/work-1.webp",
    aspect: "4/3",
    links: [
      { label: "Live project", url: "https://example.com/" },
      { label: "GitHub", url: "https://github.com/" },
    ],
    description: "A searchable index for organizing a personal collection.",
  },
  {
    title: "Form Study",
    slug: "form-study",
    year: "2026",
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
