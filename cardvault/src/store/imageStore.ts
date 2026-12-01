import { create } from 'zustand';
import { cardKey, loadUserImages, packKey, prepareImage, resolveCardImage, resolvePackImage, saveUserImage } from '@/services/realImages';
import type { ParallelId } from '@/types';
import { toast } from './uiStore';

interface ImageStore {
  images: Record<string, string>;
  loaded: boolean;
}

export const useImages = create<ImageStore>(() => ({ images: {}, loaded: false }));

if (typeof window !== 'undefined') {
  void loadUserImages().then((images) => useImages.setState({ images, loaded: true }));
}

async function put(key: string, file: File | null, kind: 'card' | 'pack') {
  try {
    const data = file ? await prepareImage(file, kind) : null;
    await saveUserImage(key, data);
    const images = { ...useImages.getState().images };
    if (data) images[key] = data;
    else delete images[key];
    useImages.setState({ images });
    toast('success', data ? 'Real photo added' : 'Photo removed', data ? 'It now shows everywhere this appears.' : undefined);
  } catch (e) {
    toast('error', 'Could not save photo', (e as Error).message);
  }
}

export const realImages = {
  /** allParallels: use this photo for every parallel of the card (otherwise only this parallel). */
  setCard: (templateId: string, parallel: ParallelId | null, file: File | null) => put(cardKey(templateId, parallel ?? undefined), file, 'card'),
  setPack: (packId: string, file: File | null) => put(packKey(packId), file, 'pack'),
  async clearAll() {
    const keys = Object.keys(useImages.getState().images);
    for (const k of keys) await saveUserImage(k, null);
    useImages.setState({ images: {} });
    toast('info', 'All real photos removed');
  },
};

export function useCardImage(templateId: string, parallel: ParallelId): string | undefined {
  return useImages((s) => resolveCardImage(s.images, templateId, parallel));
}

export function usePackImage(packId: string): string | undefined {
  return useImages((s) => resolvePackImage(s.images, packId));
}
