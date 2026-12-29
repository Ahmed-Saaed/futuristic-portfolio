import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { LoaderSection } from '@/components/sections/LoaderSection';
import { HeroSection } from '@/components/sections/HeroSection';
import { AboutSection } from '@/components/sections/AboutSection';
import { CapabilitiesSection } from '@/components/sections/CapabilitiesSection';
import { WorkSection } from '@/components/sections/WorkSection';
import { EngineeringSection } from '@/components/sections/EngineeringSection';
import { ContactSection } from '@/components/sections/ContactSection';
import { loadProjects } from '@/lib/projects/project-service';

export const revalidate = 300;

export default async function HomePage() {
  const projects = await loadProjects();

  return (
    <>
      <LoaderSection />
      <Header />
      <main id="main-content" className="relative min-h-screen bg-obsidian">
        <HeroSection />
        <AboutSection />
        <CapabilitiesSection />
        <WorkSection projects={projects} />
        <EngineeringSection />
        <ContactSection />
      </main>
      <Footer />
    </>
  );
}

