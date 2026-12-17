import { pageMetadata } from "@/config/metadata";
import { getProjects } from "@/content/api";

export const metadata = pageMetadata("/projects", "Projects", "BiliSub, wpKnowledge and 0xApple’s Blog.");

export default async function ProjectsPage() {
  const projects = await getProjects();
  return (
    <>
      <h1 className="page-title">Projects</h1>
      <ul className="project-list">
        {projects.map(project => (
          <li key={project.repository}>
            <a href={project.repository} aria-label={project.name + " · GitHub"}>
              {project.name} <span aria-hidden="true">↗</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
