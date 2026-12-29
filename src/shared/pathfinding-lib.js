const NODE = typeof process !== 'undefined' && Boolean(process.versions?.node);

const PF = NODE ? await loadNodeLibrary() : await loadBrowserLibrary();

export default PF;

async function loadNodeLibrary() {
  const loaded = await import('pathfinding');
  return loaded.default ?? loaded;
}

async function loadBrowserLibrary() {
  const modules = new Map();
  const files = [
    '/node_modules/heap/lib/heap.js',
    '/node_modules/heap/index.js',
    '/node_modules/pathfinding/src/core/Node.js',
    '/node_modules/pathfinding/src/core/DiagonalMovement.js',
    '/node_modules/pathfinding/src/core/Heuristic.js',
    '/node_modules/pathfinding/src/core/Util.js',
    '/node_modules/pathfinding/src/core/Grid.js',
    '/node_modules/pathfinding/src/finders/JumpPointFinderBase.js',
    '/node_modules/pathfinding/src/finders/JPFNeverMoveDiagonally.js',
    '/node_modules/pathfinding/src/finders/JPFAlwaysMoveDiagonally.js',
    '/node_modules/pathfinding/src/finders/JPFMoveDiagonallyIfAtMostOneObstacle.js',
    '/node_modules/pathfinding/src/finders/JPFMoveDiagonallyIfNoObstacles.js',
    '/node_modules/pathfinding/src/finders/JumpPointFinder.js',
  ];
  for (const url of files) {
    modules.set(url, await evaluateCommonJs(url, modules));
  }
  return {
    Grid: modules.get('/node_modules/pathfinding/src/core/Grid.js'),
    Util: modules.get('/node_modules/pathfinding/src/core/Util.js'),
    DiagonalMovement: modules.get('/node_modules/pathfinding/src/core/DiagonalMovement.js'),
    JumpPointFinder: modules.get('/node_modules/pathfinding/src/finders/JumpPointFinder.js'),
  };
}

async function evaluateCommonJs(url, modules) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${url}`);
  const source = await response.text();
  const module = { exports: {} };
  const require = (spec) => {
    const resolved = resolveCommonJs(url, spec);
    if (!modules.has(resolved)) {
      throw new Error(`Pathfinding module ${resolved} is not loaded`);
    }
    return modules.get(resolved);
  };
  const evaluate = new Function('require', 'module', 'exports', source);
  evaluate(require, module, module.exports);
  return module.exports;
}

function resolveCommonJs(fromUrl, spec) {
  if (spec === 'heap') return '/node_modules/heap/index.js';
  const base = fromUrl.slice(0, fromUrl.lastIndexOf('/') + 1);
  const resolved = new URL(spec, `http://pathfinding.local${base}`).pathname;
  return resolved.endsWith('.js') ? resolved : `${resolved}.js`;
}
