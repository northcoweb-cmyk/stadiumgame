import { Camera, ExternalLink } from 'lucide-react';
import { PageHeader, Screen } from '@/components/common/ui';
import { PLAYER_BY_ID } from '@/data/players';
import { PLAYER_PHOTOS } from '@/data/players/photos';

/** Attribution for every bundled player photo (required by their Creative Commons licenses). */
export function CreditsScreen() {
  const entries = Object.entries(PLAYER_PHOTOS).sort((a, b) => (PLAYER_BY_ID[a[0]]?.name ?? a[0]).localeCompare(PLAYER_BY_ID[b[0]]?.name ?? b[0]));
  return (
    <Screen>
      <PageHeader title="Credits" subtitle={`${entries.length} freely licensed player photos`} back backTo="/settings" />
      <p className="panel mb-3 p-4 text-[12.5px] leading-relaxed text-ink-300">
        Team and league logos are from ESPN's public logo CDN; the Topps and Upper Deck logos are from Wikimedia Commons. All logos are trademarks of their respective owners, used for identification only. Player photos come from Wikimedia Commons and are used under their Creative Commons or public-domain licenses. They were cropped and resized for the card frames. Card designs are original illustrations — they are not photographs of physical trading cards. Players without a freely licensed photo show their team logo instead.
      </p>
      <div className="panel divide-y divide-white/[0.05]">
        {entries.map(([id, p]) => (
          <a key={id} href={p.source} target="_blank" rel="noreferrer noopener" className="flex items-center gap-3 px-4 py-3 active:bg-white/[0.03]">
            <img src={p.file} alt="" loading="lazy" className="h-12 w-10 shrink-0 rounded-md object-cover" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-semibold text-white">{PLAYER_BY_ID[id]?.name ?? id}</div>
              <div className="truncate text-[11.5px] text-ink-300">{p.author}</div>
              <div className="truncate text-[11px] text-ink-400">{p.license} · Wikimedia Commons</div>
            </div>
            <ExternalLink size={14} className="shrink-0 text-ink-400" />
          </a>
        ))}
        {entries.length === 0 && (
          <div className="flex items-center gap-2 px-4 py-5 text-[13px] text-ink-400">
            <Camera size={16} /> No photos bundled.
          </div>
        )}
      </div>
    </Screen>
  );
}
