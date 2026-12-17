export const siteConfig = {
  name: "0xApple's Blog",
  title: "Personal Blog",
  description:
    "Skelita Lynn (0xApple) shares open-source projects and technical notes on AI agents, Web3 and full-stack development.",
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
