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
  id: string;
  repository: string;
  summary: string;
  tags: string[];
};

export type ProjectCatalog = {
  revision: number;
  items: Project[];
  featured: string[];
};
