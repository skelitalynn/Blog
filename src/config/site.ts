export const siteConfig = {
  name: "0xApple's Blog",
  title: "Personal Blog",
  description:
    "A minimal personal website with writing-first posts and clean, readable design.",
  links: {
    github: "https://github.com/skelitalynn",
    x: "https://x.com/LynnSkelita",
    email: "mailto:skelitalynn@gmail.com",
    rss: "/rss.xml",
  },
  nav: [
    { href: "/about", label: "About" },
    { href: "/projects", label: "Projects" },
    { href: "/blog", label: "Posts" },
  ],
} as const;
