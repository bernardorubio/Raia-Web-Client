/**
 * Converts a title to a URL-friendly slug
 * @param title The title to convert
 * @returns A kebab-case slug
 */
export function titleToSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .trim()
      // Replace accented characters
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      // Replace spaces and special characters with hyphens
      .replace(/[^a-z0-9]+/g, '-')
      // Remove leading/trailing hyphens
      .replace(/^-+|-+$/g, '')
  );
}

/**
 * Project ids and slugs, read from src/content/projects/<lang>/<slug>.json.
 * Only the "id" and "slug" fields are imported (not the whole project).
 * The "?project-index" query makes Vite treat these as separate modules
 * from the ones mockProjects.ts loads, so the full project data (body,
 * meta, etc.) does not end up in the main bundle.
 */
const projectIdFiles = import.meta.glob<string>(
  '../content/projects/*/*.json',
  { eager: true, import: 'id', query: '?project-index' }
);
const projectSlugFiles = import.meta.glob<string>(
  '../content/projects/*/*.json',
  { eager: true, import: 'slug', query: '?project-index' }
);

const projectSlugById: Record<string, string> = {};
const projectIdBySlug: Record<string, string> = {};
for (const [path, id] of Object.entries(projectIdFiles)) {
  const slug = projectSlugFiles[path];
  if (id && slug) {
    projectSlugById[id] ??= slug;
    projectIdBySlug[slug] ??= id;
  }
}

/**
 * Gets a project slug from the project content files.
 * Falls back to a slug generated from the title for unknown ids.
 */
export function getProjectSlug(id: string, title: string): string {
  return projectSlugById[id] || titleToSlug(title);
}

/**
 * Gets a project id from its slug, or null if no project uses that slug
 */
export function getProjectIdFromSlug(slug: string): string | null {
  return projectIdBySlug[slug] || null;
}

/**
 * Gets an event slug based on the known event titles
 * This is a mapping of known events to ensure consistent slugs
 */
export function getEventSlug(id: string, title: string): string {
  // Mapping of known event IDs to their expected slugs
  const knownSlugs: Record<string, string> = {
    '1': 'conferencia-raia-2025',
    '2': 'llm-spring-school',
    '3': 'hackathon-raia-monks',
  };

  // Use known slug if available, otherwise generate from title
  return knownSlugs[id] || titleToSlug(title);
}

/**
 * Creates a reverse mapping from slug to event ID
 */
export function getEventIdFromSlug(slug: string): string | null {
  const slugToId: Record<string, string> = {
    'conferencia-raia-2025': '1',
    'llm-spring-school': '2',
    'hackathon-raia-monks': '3',
  };

  return slugToId[slug] || null;
}
