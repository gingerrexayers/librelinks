'use client';
import Shows from '@/components/shows/shows';

// Add renderers here alongside their definitions in lib/blocks.js.
const renderers = { shows: Shows };
export default function ProfileBlock({ block, isPreview = false }) {
  const Renderer = renderers[block.blockType];
  return Renderer ? (
    <Renderer config={block.blockConfig} isPreview={isPreview} />
  ) : null;
}
