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
  projectTitle: ["Selected", "Project"] as const,
  aboutUrl: "#about",
  about: {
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
      statement: "I work where application development meets design systems: building apps that feel fast, calm, and consistent, and taking them all the way from idea to the app stores.",
      image: { src: "/work-0.webp", alt: "" },
      groups: [
        {
          title: "Development",
          items: ["Application Engineering", "Backend Engineering", "Database Design"],
        },
        {
          title: "Design",
          items: ["Mobile Interface", "Web Interface"],
        },
      ],
    },
    stack: {
      label: "Tech stack",
      // Append stickers here. The board grows with the collection.
      items: [
        { name: "Java", icon: "java" },
        { name: "C", icon: "c" },
        { name: "Dart", icon: "dart" },
        { name: "Python", icon: "python" },
        { name: "JavaScript", icon: "javascript" },
        { name: "TypeScript", icon: "typescript" },
        { name: "Go", icon: "go" },
        { name: "Flutter", icon: "flutter" },
        { name: "React", icon: "react" },
        { name: "FastAPI", icon: "fastapi" },
        { name: "Express.js", icon: "express" },
        { name: "PostgreSQL", icon: "postgresql" },
        { name: "MongoDB", icon: "mongodb" },
        { name: "Redis", icon: "redis" },
        { name: "SQLite", icon: "sqlite" },
        { name: "Hive", icon: "hive" },
        { name: "GitHub Actions", icon: "githubactions" },
        { name: "Docker", icon: "docker" },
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
      ],
    },
  },
  name: "Mirza Akash Kabir",
  introOpener: "Hello,",
  intro:
    "I’m Mirza, a software engineer based in India. I build thoughtful tools and web experiences, and I like finding small ways to make them a little more human.",
};
