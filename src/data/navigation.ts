import type { HeroContent, NavItem, SocialLinkItem } from '@/types/common';

export const BRAND_CONFIG = {
  name: "AHMED SAAED",
  monogram: 'AS',
  tagline: 'ENGINEERING IDEAS INTO EXPERIENCES.',
} as const;

export const NAVIGATION_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'about', label: 'About', href: '#about' },
  { id: 'skills', label: 'Skills', href: '#skills' },
  { id: 'work', label: 'Work', href: '#work' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

export const HEADER_CTA = {
  label: "Let's Talk",
  href: '#contact',
} as const;

export const SOCIAL_LINKS: SocialLinkItem[] = [
  {
    id: 'github',
    label: 'GitHub',
    href: 'https://github.com/Ahmed-Saaed',
    ariaLabel: "Ahmed Saaed on GitHub",
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/ahmed-saaed',
    ariaLabel: "Ahmed Saaed on LinkedIn",
  },
  {
    id: 'email',
    label: 'Email',
    href: 'mailto:ahmed.saaed.abdelglel@gmail.com',
    ariaLabel: "Email Ahmed Saaed at ahmed.saaed.abdelglel@gmail.com",
  },
];

export const HERO_CONTENT: HeroContent = {
  sectionIndex: '01',
  totalSections: '07',
  eyebrow: 'ENGINEERING IDEAS INTO EXPERIENCES.',
  headlineLines: {
    line1Prefix: 'I',
    line1Build: 'BUILD',
    line1Digital: 'DIGITAL',
    line2Products: 'PRODUCTS',
    line2That: 'THAT',
    line3MoveIdeas: 'MOVE IDEAS',
    line3Forward: 'FORWARD.',
  },
  fullHeadline: 'I BUILD DIGITAL PRODUCTS THAT MOVE IDEAS FORWARD.',
  roles: ['React Native Developer', 'Full-Stack Engineer', 'Problem Solver'],
  primaryCta: {
    label: 'Explore My Work',
    href: '#work',
  },
  secondaryCta: {
    label: "Let's Build Together",
    href: '#contact',
  },
  scrollCueLabel: 'Scroll to explore',
  portrait: {
    src: '/images/ahmed-hero-portrait.jpg',
    fallbackSrc: '/images/ahmed-source-portrait.jpg',
    alt: "Ahmed Saaed — React Native Developer and Full-Stack Engineer",
  },
};

