// A Link without blockType is a legacy link. Modules share ordering/visibility
// with links; each type owns its renderer, editor route and versioned config.
export const BLOCK_TYPES = {
  shows: { title: 'Upcoming shows', editor: '/admin/shows', version: 1 },
};
export function getBlockDefinition(type) {
  return Object.hasOwn(BLOCK_TYPES, type || '') ? BLOCK_TYPES[type] : null;
}
