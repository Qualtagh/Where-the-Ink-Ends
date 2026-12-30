import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_LAYOUT, isDirectoryEntry } from './site.js';

const CHECKED_EXTENSIONS = new Set(['.css', '.html', '.js', '.mjs']);

export function buildSite({ root, layout, outDir }) {
  const files = listSiteFiles(root, layout);
  const problems = files.flatMap((file) => findAbsoluteUrls(file, layout));
  if (problems.length > 0) {
    throw new Error(`Absolute URLs break a site served from a sub-path:\n${problems.join('\n')}`);
  }
  fs.rmSync(outDir, { recursive: true, force: true });
  for (const { urlPath, source } of files) {
    const target = path.join(outDir, urlPath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
  return files.length;
}

function listSiteFiles(root, layout) {
  return layout.flatMap((entry) => {
    const source = path.join(root, entry.source);
    if (!isDirectoryEntry(entry)) return [{ urlPath: entry.urlPath, source }];
    return fs
      .readdirSync(source, { recursive: true, withFileTypes: true })
      .filter((item) => item.isFile())
      .map((item) => {
        const file = path.join(item.parentPath, item.name);
        const relative = path.relative(source, file).split(path.sep).join('/');
        return { urlPath: entry.urlPath + relative, source: file };
      });
  });
}

function findAbsoluteUrls({ urlPath, source }, layout) {
  if (!CHECKED_EXTENSIONS.has(path.extname(urlPath))) return [];
  const pattern = absoluteUrlPattern(layout);
  return fs
    .readFileSync(source, 'utf8')
    .split('\n')
    .flatMap((line, index) =>
      [...line.matchAll(pattern)].map((match) => `${urlPath}:${index + 1}: ${match[0]}`),
    );
}

function absoluteUrlPattern(layout) {
  const topDirectories = layout
    .map(({ urlPath }) => urlPath.split('/')[0])
    .filter((name) => name !== '');
  const siteDirectories = [...new Set([...topDirectories, 'node_modules'])].join('|');
  return new RegExp(
    [
      String.raw`\b(?:src|href)\s*=\s*["']?/[^\s"'>]*`,
      String.raw`\burl\(\s*["']?/[^\s"')]*`,
      String.raw`\b(?:from|import|fetch|URL)\s*\(?\s*["'\x60]/[^"'\x60]*`,
      String.raw`["'\x60]/(?:${siteDirectories})/[^"'\x60]*`,
    ].join('|'),
    'g',
  );
}

if (import.meta.main) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const outDir = path.join(root, 'dist');
  try {
    const count = buildSite({ root, layout: SITE_LAYOUT, outDir });
    console.log(`${count} files written to ${outDir}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
