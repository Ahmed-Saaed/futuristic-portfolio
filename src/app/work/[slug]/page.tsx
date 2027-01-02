import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { ProjectCaseStudy } from '@/components/project/ProjectCaseStudy';
import { loadProjectBySlug, loadProjects } from '@/lib/projects/project-service';

export const revalidate = 300;

interface CaseStudyPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const projects = await loadProjects();
  return projects.map((project) => ({
    slug: project.slug,
  }));
}

export async function generateMetadata({
  params,
}: CaseStudyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await loadProjectBySlug(slug);

  if (!project) {
    return {
      title: "Project Not Found — AHMED SAAED",
    };
  }

  return {
    title: `${project.title} (${project.categoryLabel}) — Case Study | AHMED SAAED`,
    description: project.description,
  };
}

export default async function CaseStudyPage({ params }: CaseStudyPageProps) {
  const { slug } = await params;
  const project = await loadProjectBySlug(slug);

  if (!project) {
    notFound();
  }

  return (
    <>
      <Header />
      <main id="main-content" className="min-h-screen bg-obsidian">
        <ProjectCaseStudy project={project} />
      </main>
    </>
  );
}
