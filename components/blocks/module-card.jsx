'use client';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import Link from 'next/link';
import axios from 'axios';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getBlockDefinition } from '@/lib/blocks';
import { signalIframe } from '@/utils/helpers';

export default function ModuleCard({ id, blockType, archived }) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id });
  const queryClient = useQueryClient();
  const definition = getBlockDefinition(blockType);
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="my-5 flex gap-3 rounded-lg border border-orange-200 bg-black p-4 text-white"
    >
      <button
        aria-label={`Move ${definition?.title || 'block'}`}
        className="min-h-[44px] min-w-[32px] touch-none text-orange-200"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={20} />
      </button>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-[#FBC18B]">
          {definition?.title || blockType}
        </p>
        <p className="text-xs text-white/60">
          {archived ? 'Hidden' : 'Visible'} · Page block
        </p>
        {definition && (
          <Link
            href={definition.editor}
            className="inline-flex min-h-[44px] items-center text-sm underline"
          >
            Manage shows
          </Link>
        )}
      </div>
      <button
        className="min-h-[44px] text-sm underline"
        onClick={async () => {
          try {
            await axios.patch(`/api/links/${id}`, { archived: !archived });
            await queryClient.invalidateQueries({ queryKey: ['links'] });
            signalIframe();
          } catch {
            toast.error('Unable to update block');
          }
        }}
      >
        {archived ? 'Show' : 'Hide'}
      </button>
    </div>
  );
}
