import path from 'node:path';

// A urlPath that is empty or ends with a slash names a directory; any other names one file.
// The first match wins, so the catch-all comes last.
export const SITE_LAYOUT = [
  { urlPath: 'src/', source: 'src' },
  { urlPath: 'fonts/', source: 'fonts' },
  { urlPath: 'vendor/pixi.mjs', source: 'node_modules/pixi.js/dist/pixi.min.mjs' },
  { urlPath: 'vendor/pixi-LICENSE.txt', source: 'node_modules/pixi.js/LICENSE' },
  { urlPath: '', source: 'public' },
];

export function isDirectoryEntry({ urlPath }) {
  return urlPath === '' || urlPath.endsWith('/');
}

export function resolveSiteFile(root, layout, urlPath) {
  const entry = layout.find((candidate) =>
    isDirectoryEntry(candidate)
      ? urlPath.startsWith(candidate.urlPath)
      : urlPath === candidate.urlPath,
  );
  if (!entry) return null;
  const source = path.join(root, entry.source);
  return isDirectoryEntry(entry)
    ? resolveInside(source, urlPath.slice(entry.urlPath.length))
    : source;
}

export function resolveInside(directory, relativePath) {
  const resolvedDirectory = path.resolve(directory);
  const resolved = path.resolve(resolvedDirectory, relativePath);
  const isInside =
    resolved === resolvedDirectory || resolved.startsWith(resolvedDirectory + path.sep);
  return isInside ? resolved : null;
}
