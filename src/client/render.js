export function createRenderer(app, atlas) {
  return {
    app,
    atlas,
    draw(world, camera) {},
  };
}
