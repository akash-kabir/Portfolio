export const NORMALIZE_SCROLL_ON_TOUCH = false;

export const contact = {
  headline: "Let’s have a chat",
  email: "mirzaakashkabir@gmail.com",
  githubUrl: "https://github.com/akash-kabir",
  githubLabel: "github.com/akash-kabir",
  linkedinUrl: "https://www.linkedin.com/in/mirza-akash-kabir",
  linkedinLabel: "linkedin.com/in/mirza-akash-kabir",
  builtBy: "Mirza Akash Kabir",
};


export const site = {
  projectTitle: ["Selected", "Projects"] as const,
  aboutUrl: "/about",
  about: {
    resumeUrl: "/Mirza-Akash-Kabir-Resume.pdf",
    eyebrow: "About / 2026",
    name: "Mirza Akash Kabir",
    greeting: "About",
    intro: [
      "I’m a software engineer who builds mobile and web apps from start to finish. When I learn something new, I look for an everyday problem I can solve with it.",
      "I love designing backends that stay fast as traffic grows. I’m just as particular about the little details that give an app personality, like the way a menu opens.",
    ],
    portrait: undefined as string | undefined,
    proficiency: {
      label: "Proficiency",
      statement: "I design backend systems for mobile and web apps. I like figuring out what needs to happen in real time, what can run in the background, and how to keep things fast as more people use the app.",
      image: { src: "/mirza-portrait.webp?v=20241130", alt: "Mirza Akash Kabir overlooking a rocky landscape" },
      groups: [
        {
          title: "Development",
          items: ["Application Engineering", "Backend Engineering", "Database Design"],
        },
        {
          title: "Design",
          items: ["Mobile Interface", "Web Interface", "Interaction Design"],
        },
      ],
    },
    stack: {
      label: "Tech stack",
      groups: [
        {
          title: "Language",
          items: [
            { name: "Java", icon: "java" },
            { name: "C", icon: "c" },
            { name: "Dart", icon: "dart" },
            { name: "Python", icon: "python" },
            { name: "JavaScript", icon: "javascript" },
            { name: "TypeScript", icon: "typescript" },
            { name: "Go", icon: "go" },
          ],
        },
        {
          title: "Framework",
          items: [
            { name: "Flutter", icon: "flutter" },
            { name: "React", icon: "react" },
            { name: "FastAPI", icon: "fastapi" },
            { name: "Express.js", icon: "express" },
          ],
        },
        {
          title: "Database",
          items: [
            { name: "PostgreSQL", icon: "postgresql" },
            { name: "MongoDB", icon: "mongodb" },
            { name: "Redis", icon: "redis" },
            { name: "SQLite", icon: "sqlite" },
            { name: "Hive", icon: "hive" },
          ],
        },
        {
          title: "DevOps",
          items: [
            { name: "GitHub Actions", icon: "githubactions" },
            { name: "Docker", icon: "docker" },
          ],
        },
      ],
    },
    interests: {
      label: "Interests",
      items: [
        {
          title: "Playing games",
          sticker: "call-of-duty",
          detail: "I love the last few seconds of a close Call of Duty match, when the whole team goes quiet and you’re listening for footsteps.",
        },
        {
          title: "Motorsport",
          sticker: "ferrari",
          detail: "I follow Formula 1 with an eye on Ferrari. Half the fun is guessing when to pit, then watching the gap change lap by lap.",
        },
        {
          title: "Architecture",
          sticker: "petronas",
          detail: "I like noticing the details that make a skyline recognizable. With the Petronas Twin Towers, my eye always goes straight to the skybridge.",
        },
        {
          title: "Photography",
          sticker: "camera",
          detail: "I like photographing familiar streets just before sunset. Sometimes it’s a long shadow or a reflection in a shop window that makes me stop.",
        },
      ],
    },
  },
  name: "Mirza Akash Kabir",
  introOpener: "Hello,",
  intro:
    "I’m Akash, a software engineer based in India. I build thoughtful tools and web experiences, and I like finding small ways to make them a little more human.",
};
