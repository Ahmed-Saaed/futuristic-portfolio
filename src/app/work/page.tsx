import { WorkArchive } from '@/components/project/WorkArchive';
import { loadProjects } from '@/lib/projects/project-service';

export const revalidate = 300;

export default async function AllProjectsPage() {
  const projects = await loadProjects();

  return <WorkArchive projects={projects} />;
}
