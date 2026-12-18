export type PostSummary = {
  _id?: string;
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  readTime?: string;
  tags: string[];
};

export type Post = PostSummary & {
  content: string[] | string;
};

export type SiteSettings = {
  title: string;
  description: string;
  aboutIntro: string;
};

export type Project = {
  name: string;
  year: string;
  repository: string;
  summary: string;
  wordmark?: { src: string; width: number; height: number };
  stack: string[];
};
