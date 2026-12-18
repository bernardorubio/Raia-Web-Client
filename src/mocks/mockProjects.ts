import { http, HttpResponse } from 'msw';

export interface ProjectReference {
  title: string;
  url: string;
  type: 'article' | 'link';
}

export interface Author {
  name: string;
  role: string;
  image: string;
  bio?: string;
  email?: string;
  linkedin?: string;
  github?: string;
  website?: string;
}

export interface MockProject {
  id: string;
  title: string;
  description: string;
  body: string;
  image?: string;
  category?: string;
  categoryIcon?: string;
  date?: string;
  technologies?: string[];
  github?: string;
  website?: string;
  featured?: boolean;
  references?: ProjectReference[];
  authors?: Author[];
  language?: string;
  excerpt?: string;
  meta?: {
    description?: string;
    team?: Author[];
    technologies?: string[];
    [key: string]: unknown;
  };
  iconType?: string;
  slug?: string;
  order?: number;
}

import { PROJECT_CATEGORY_ICONS_STRINGS as PROJECT_CATEGORY_ICONS } from '../utils/iconMappings';
export { PROJECT_CATEGORY_ICONS };

/**
 * Project content lives in src/content/projects/<lang>/<slug>.json,
 * one file per project per language. Each file already includes the
 * long-form HTML in "body"; "order" defines the position in the list.
 */
const projectFiles = import.meta.glob<MockProject>(
  '../content/projects/*/*.json',
  { eager: true, import: 'default' }
);

function loadProjects(lang: string): MockProject[] {
  return Object.entries(projectFiles)
    .filter(([path]) => {
      const segments = path.split('/');
      return segments[segments.length - 2] === lang;
    })
    .map(([, project]) => project)
    .sort(
      (a, b) =>
        (a.order ?? Number.MAX_SAFE_INTEGER) -
          (b.order ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id)
    );
}

export const mockProjectsPt: MockProject[] = loadProjects('pt');
export const mockProjectsEn: MockProject[] = loadProjects('en');
export const mockProjectsEs: MockProject[] = loadProjects('es');

export const mockProjects: MockProject[] = [
  ...mockProjectsPt,
  ...mockProjectsEn,
  ...mockProjectsEs,
];

export const projectHandlers = [
  http.get('/api/projects', ({ request }) => {
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '9');
    const lang = url.searchParams.get('lang') || 'pt';

    // Filter projects by language
    const filteredProjects = mockProjects.filter(
      (project) =>
        project.language === lang || (lang === 'pt' && !project.language)
    );

    const start = (page - 1) * limit;
    const end = Math.min(start + limit, filteredProjects.length);
    const paginatedProjects = filteredProjects.slice(start, end);

    return HttpResponse.json({
      projects: paginatedProjects,
      totalPages: Math.ceil(filteredProjects.length / limit),
      currentPage: page,
      totalItems: filteredProjects.length,
    });
  }),

  http.get('/api/projects/:id', ({ params, request }) => {
    const { id } = params;
    const url = new URL(request.url);
    const lang = url.searchParams.get('lang') || 'pt';

    // Find project with the specified language
    let project = mockProjects.find((p) => p.id === id && p.language === lang);

    // If not found and language is not Portuguese, fallback to Portuguese
    if (!project && lang !== 'pt') {
      project = mockProjects.find(
        (p) => p.id === id && (p.language === 'pt' || !p.language)
      );

      if (project) {
        return HttpResponse.json({
          ...project,
          langUsed: 'pt',
        });
      }
    }

    if (project) {
      return HttpResponse.json({
        ...project,
        langUsed: project.language || 'pt',
      });
    }

    return HttpResponse.json(
      { error: `Projeto não encontrado: ${id}` },
      { status: 404 }
    );
  }),
];
