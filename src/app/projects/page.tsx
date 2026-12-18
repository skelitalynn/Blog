import { ProjectList } from "@/components/project-list";
import { pageMetadata } from "@/config/metadata";
import { getProjects } from "@/content/api";

export const metadata = pageMetadata("/projects", "Projects", "Projects by Skelita Lynn.");

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  return <ProjectList initial={await getProjects()} />;
}
