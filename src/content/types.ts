export type Post = {
  _id?: string;
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  readTime?: string;
  tags: string[];
  content: string[];
};

export type SiteSettings = {
  title?: string;
  description?: string;
  aboutIntro?: string;
  aboutParagraphs?: string[];
};

export type Project = {
  name: string;
  year: string;
  summary: string;
  stack: string[];
};
