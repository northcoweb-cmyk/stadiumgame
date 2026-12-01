import { Camera, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { cn } from '@/lib/cn';

/**
 * "Add real photo" control. On iPhone the picker offers Take Photo / Photo Library,
 * so players can use pictures of their own real cards and packs.
 */
export function RealPhotoButton({ label, hasPhoto, onPick, onRemove, className }: { label: string; hasPhoto: boolean; onPick: (f: File) => void; onRemove: () => void; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={cn('flex gap-2', className)}>
      <button className="btn btn-secondary flex-1" onClick={() => input.current?.click()}>
        <Camera size={16} /> {hasPhoto ? 'Replace real photo' : label}
      </button>
      {hasPhoto && (
        <button className="btn btn-secondary px-3" aria-label="Remove real photo" onClick={onRemove}>
          <Trash2 size={16} />
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onPick(f);
        }}
      />
    </div>
  );
}
