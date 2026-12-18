import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  MockProject,
  mockProjectsEn,
  mockProjectsEs,
  mockProjectsPt,
} from '../mocks/mockProjects';
import { getProjectIdFromSlug, getProjectSlug } from '../utils/slugUtils';

const projectsByLanguage: Record<string, MockProject[]> = {
  pt: mockProjectsPt,
  en: mockProjectsEn,
  es: mockProjectsEs,
};

/**
 * Images referenced by the project content that were already missing
 * from public/ before the content was split into one file per project
 * (tag painel-inicio). Remove entries from here as they get fixed.
 */
const KNOWN_MISSING_IMAGES = new Set([
  '/team/bonecheck/ademir.png',
  '/team/ecovision/artur-de-vlieger-lima.png',
  '/team/ecovision/gustavo-sampaio.png',
  '/team/ecovision/pedro-figueiredo.png',
]);

const sortedIds = (projects: MockProject[]) => projects.map((p) => p.id).sort();
const sortedSlugs = (projects: MockProject[]) =>
  projects.map((p) => p.slug).sort();

const imageExists = (image: string) =>
  existsSync(join(process.cwd(), 'public', image));

function referencedImages(project: MockProject): string[] {
  const team = (project.meta?.team ?? []) as { image?: string }[];
  return [project.image, ...team.map((member) => member.image)].filter(
    (image): image is string => Boolean(image)
  );
}

describe('project content files', () => {
  it('has projects in every language', () => {
    for (const projects of Object.values(projectsByLanguage)) {
      expect(projects.length).toBeGreaterThan(0);
    }
  });

  it('has the same ids and slugs in every language', () => {
    const ptIds = sortedIds(mockProjectsPt);
    const ptSlugs = sortedSlugs(mockProjectsPt);
    for (const projects of Object.values(projectsByLanguage)) {
      expect(sortedIds(projects)).toEqual(ptIds);
      expect(sortedSlugs(projects)).toEqual(ptSlugs);
    }
  });

  it('uses the same slug for an id in every language', () => {
    for (const projects of Object.values(projectsByLanguage)) {
      for (const project of projects) {
        const pt = mockProjectsPt.find((p) => p.id === project.id);
        expect(project.slug).toBe(pt?.slug);
      }
    }
  });

  it('has no repeated ids or slugs within a language', () => {
    for (const projects of Object.values(projectsByLanguage)) {
      const ids = projects.map((p) => p.id);
      const slugs = projects.map((p) => p.slug);
      expect(new Set(ids).size).toBe(ids.length);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it('matches the language folder with the language field', () => {
    for (const [lang, projects] of Object.entries(projectsByLanguage)) {
      for (const project of projects) {
        expect(project.language).toBe(lang);
      }
    }
  });

  it('has non-empty slug, title, description and body', () => {
    const empty = Object.values(projectsByLanguage)
      .flat()
      .flatMap((project) =>
        (['slug', 'title', 'description', 'body'] as const)
          .filter((field) => !project[field]?.trim())
          .map((field) => `${project.language}/${project.id}.${field}`)
      );
    expect(empty).toEqual([]);
  });

  it('references only images that exist in public/', () => {
    const missing = Object.values(projectsByLanguage)
      .flat()
      .flatMap(referencedImages)
      .filter((image) => !KNOWN_MISSING_IMAGES.has(image))
      .filter((image) => !imageExists(image));
    expect(missing).toEqual([]);
  });

  it('keeps the known-missing image list up to date', () => {
    const nowPresent = [...KNOWN_MISSING_IMAGES].filter(imageExists);
    expect(nowPresent).toEqual([]);
  });

  it('maps every project id to a slug and back', () => {
    for (const projects of Object.values(projectsByLanguage)) {
      for (const project of projects) {
        const slug = getProjectSlug(project.id, project.title);
        expect(slug).toBe(project.slug);
        expect(getProjectIdFromSlug(slug)).toBe(project.id);
      }
    }
  });

  it('keeps the old title-based fallback for unknown projects', () => {
    expect(getProjectSlug('unknown-id', 'Título Novo Ação')).toBe(
      'titulo-novo-acao'
    );
    expect(getProjectIdFromSlug('does-not-exist')).toBeNull();
  });
});
