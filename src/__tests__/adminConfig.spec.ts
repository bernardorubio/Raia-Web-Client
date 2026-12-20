import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { AVAILABLE_LANGUAGES } from '../context/languageContextUtils';

/**
 * Checks that the Sveltia CMS panel (public/admin) stays consistent with the
 * project content files it edits. The repo has no YAML parser as a direct
 * dependency, so config.yml is read as text with simple patterns.
 */

const root = process.cwd();
const configText = readFileSync(join(root, 'public/admin/config.yml'), 'utf-8');
const indexHtml = readFileSync(join(root, 'public/admin/index.html'), 'utf-8');
const contentDir = join(root, 'src/content/projects');

const contentLocales = readdirSync(contentDir).sort();
const projectFiles = contentLocales.flatMap((locale) =>
  readdirSync(join(contentDir, locale))
    .filter((file) => file.endsWith('.json'))
    .map((file) => ({
      locale,
      file,
      data: JSON.parse(
        readFileSync(join(contentDir, locale, file), 'utf-8')
      ) as Record<string, unknown>,
    }))
);

/** Field names declared in config.yml, in block or flow style. */
const configFieldNames = new Set(
  [...configText.matchAll(/(?:^\s*-\s*|\{\s*)name:\s*([A-Za-z_]+)/gm)].map(
    (match) => match[1]
  )
);

/** Every key used in the content files, including nested ones. */
function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    value.forEach((item) => collectKeys(item, keys));
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      keys.add(key);
      collectKeys(child, keys);
    }
  }
  return keys;
}

/** Text of the field block that starts with `- name: <fieldName>`. */
function fieldBlock(fieldName: string): string {
  const lines = configText.split('\n');
  const header = new RegExp(`^( *)- name: ${fieldName}\\s*$`);
  const start = lines.findIndex((line) => header.test(line));
  if (start === -1) {
    throw new Error(`Field "${fieldName}" not found in config.yml`);
  }
  const indent = lines[start].match(header)![1].length;
  const end = lines.findIndex((line, index) => {
    if (index <= start || line.trim() === '') return false;
    const lineIndent = line.length - line.trimStart().length;
    // The block ends at the next item of the same list or at a parent key.
    return (
      lineIndent < indent ||
      (lineIndent === indent && line.trimStart().startsWith('- '))
    );
  });
  return lines.slice(start, end === -1 ? undefined : end).join('\n');
}

/** Options listed under `options:` in a field block (block style). */
function blockOptions(block: string): string[] {
  const afterOptions = block.split(/^\s*options:\s*$/m)[1] ?? '';
  return [...afterOptions.matchAll(/^\s*-\s*(.+?)\s*$/gm)].map((m) => m[1]);
}

describe('admin panel (Sveltia CMS) config', () => {
  it('declares every key used in the project content files', () => {
    const usedKeys = new Set<string>();
    projectFiles.forEach(({ data }) => collectKeys(data, usedKeys));
    const missing = [...usedKeys].filter((key) => !configFieldNames.has(key));
    expect(missing).toEqual([]);
  });

  it('saves only to the fork, never to main or the official repo', () => {
    expect(configText).toMatch(
      /^\s*repo:\s*bernardorubio\/Raia-Web-Client\s*$/m
    );
    const branch = configText.match(/^\s*branch:\s*(\S+)\s*$/m)?.[1];
    expect(branch).toBeDefined();
    expect(['main', 'master']).not.toContain(branch);
    expect(configText.toLowerCase()).not.toContain('gruporaia');
  });

  it('points the projects collection at the files the site loads', () => {
    expect(configText).toMatch(/^\s*folder:\s*\/?src\/content\/projects\s*$/m);
    expect(configText).toMatch(/^\s*format:\s*json\s*$/m);
    expect(configText).toMatch(/^\s*extension:\s*json\s*$/m);
    expect(configText).toMatch(/^\s*structure:\s*multiple_folders\s*$/m);
  });

  it('uses the same locales as the content folders and the site', () => {
    const locales = configText
      .match(/^\s*locales:\s*\[([^\]]*)\]/m)?.[1]
      .split(',')
      .map((locale) => locale.trim())
      .sort();
    expect(locales).toEqual(contentLocales);
    expect(locales).toEqual([...AVAILABLE_LANGUAGES].sort());
  });

  it('accepts every existing slug with the slug field pattern', () => {
    const pattern = fieldBlock('slug').match(/pattern:\s*\["([^"]+)"/)?.[1];
    expect(pattern).toBeDefined();
    const regex = new RegExp(pattern!);
    const rejected = projectFiles
      .map(({ data }) => String(data.slug))
      .filter((slug) => !regex.test(slug));
    expect(rejected).toEqual([]);
  });

  it('offers every existing iconType in the select options', () => {
    const options = blockOptions(fieldBlock('iconType'));
    const missing = projectFiles
      .map(({ data }) => data.iconType)
      .filter((icon) => icon !== undefined && !options.includes(String(icon)));
    expect(missing).toEqual([]);
  });

  it('offers every existing reference type in the select options', () => {
    const options = fieldBlock('type')
      .match(/options:\s*\[([^\]]*)\]/)?.[1]
      .split(',')
      .map((option) => option.trim());
    const used = projectFiles.flatMap(({ data }) =>
      ((data.references ?? []) as { type?: string }[]).map((ref) => ref.type)
    );
    expect(used.filter((type) => !options?.includes(String(type)))).toEqual([]);
  });

  // Needs a YAML parser to know which fields are required, including the
  // ones nested in lists. Checked once with a separate script for now.
  it.todo('has a value in every existing file for each required field');
});

describe('admin panel page', () => {
  it('loads the Sveltia CMS script as a classic script', () => {
    const script = indexHtml.match(/<script[^>]*sveltia-cms\.js[^>]*>/)?.[0];
    expect(script).toBeDefined();
    expect(script).not.toMatch(/type=["']module["']/);
  });
});
