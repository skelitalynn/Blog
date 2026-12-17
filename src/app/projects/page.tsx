
import { PageIntro } from "@/components/page-intro";
import { pageMetadata } from "@/config/metadata";
import { getProjects } from "@/content/api";

export const metadata = pageMetadata("/projects", "Projects", "Explore BiliSub, wpKnowledge and the source for this blog on GitHub.");

export default async function ProjectsPage() {
  const projects = await getProjects();
  return (
    <div className="space-y-10 pb-16">
      <PageIntro
        eyebrow="Work"
        title="Selected Projects"
        description="Open-source tools and collaborative projects I work on."
      />
      <div className="grid gap-5">
        {projects.map((project) => (
          <article key={project.name} className="rounded-2xl border border-line/80 bg-panel p-6">
            <div className="flex justify-between text-sm text-muted">
              <span>{project.year}</span>
              <a href={project.repository} aria-label={`${project.name} on GitHub`} className="hover:text-text hover:underline">
                GitHub <span aria-hidden="true">↗</span>
              </a>
            </div>
            <h2 className="pt-2 font-serif text-3xl">{project.name}</h2>
            <p className="pt-3 leading-relaxed text-muted">{project.summary}</p>
            <p className="pt-4 text-sm text-muted">{project.stack.join(" / ")}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
