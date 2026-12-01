import { realImages, useImages } from '@/store/imageStore';
import { bundledCounts } from '@/services/realImages';
import { Camera, ChevronRight, Download, HardDrive, Info, RotateCcw, Smartphone, Upload, Volume2 } from 'lucide-react';
import { navigate } from '@/hooks/useRoute';
import { PLAYER_PHOTOS } from '@/data/players/photos';
import { useRef, useState } from 'react';
import { PageHeader, Screen, SectionTitle, Sheet } from '@/components/common/ui';
import { GAME_CONFIG } from '@/config/gameConfig';
import { useGame } from '@/hooks/useGame';
import { cn } from '@/lib/cn';
import { shortDate } from '@/lib/format';
import { exportSave, storageAvailable } from '@/services/persistence';
import { SAVE_VERSION } from '@/services/state';
import { game } from '@/store/actions';
import { flushSave, getState } from '@/store/gameStore';
import { toast, useUi } from '@/store/uiStore';
import type { Settings } from '@/types';

export function SettingsScreen() {
  const settings = useGame((s) => s.settings);
  const username = useGame((s) => s.profile.username);
  const createdAt = useGame((s) => s.createdAt);
  const cards = useGame((s) => s.cards.length);
  const askConfirm = useUi((s) => s.askConfirm);
  const [importOpen, setImportOpen] = useState(false);
  const photoCount = useImages((s) => Object.keys(s.images).length);
  const bundled = bundledCounts();

  const toggle = (k: keyof Settings) => game.updateSettings({ [k]: !settings[k] });

  const download = () => {
    flushSave();
    const text = exportSave(getState());
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cardvault-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('success', 'Backup file created', 'Keep it somewhere safe (Files, iCloud Drive…).');
  };

  const copy = async () => {
    flushSave();
    try {
      await navigator.clipboard.writeText(exportSave(getState()));
      toast('success', 'Save copied to clipboard', 'Paste it into Notes or a message to keep it safe.');
    } catch {
      toast('error', 'Clipboard unavailable', 'Use “Download backup file” instead.');
    }
  };

  return (
    <Screen>
      <PageHeader title="Settings" back />
      <SectionTitle title="Gameplay" icon={Volume2} />
      <div className="panel divide-y divide-white/[0.05]">
        <Toggle label="Sound effects" desc="Pack tears, card flips and reveal chimes" on={settings.sound} onClick={() => toggle('sound')} />
        <Toggle label="Reduced motion" desc="Shorter animations and no foil drift" on={settings.reducedMotion} onClick={() => toggle('reducedMotion')} />
        <Toggle label="Confirm sales" desc="Ask before quick-selling valuable cards" on={settings.confirmSells} onClick={() => toggle('confirmSells')} />
        <Toggle label="Haptics" desc="Vibration on supported devices" on={settings.haptics} onClick={() => toggle('haptics')} />
      </div>

      <SectionTitle title="Backup & Restore" icon={HardDrive} />
      <div className="panel space-y-2.5 p-4">
        <p className="text-[12.5px] leading-relaxed text-ink-300">Your vault saves automatically on this device{storageAvailable() ? '' : ' (storage is unavailable in this browser mode — progress will not persist!)'}. Export a backup to move it to another device or protect it.</p>
        <button className="btn btn-secondary w-full" onClick={download}><Download size={16} /> Download backup file</button>
        <button className="btn btn-secondary w-full" onClick={copy}><Download size={16} /> Copy save to clipboard</button>
        <button className="btn btn-secondary w-full" onClick={() => setImportOpen(true)}><Upload size={16} /> Restore from backup</button>
      </div>

      <SectionTitle title="Real Card & Pack Photos" icon={Camera} />
      <div className="panel space-y-2.5 p-4">
        <p className="text-[12.5px] leading-relaxed text-ink-300">
          Open any card or pack and tap <b>Add real photo</b> to use a picture of the real thing. {photoCount} photo{photoCount === 1 ? '' : 's'} saved on this device
          {bundled.cards + bundled.packs > 0 ? `, plus ${bundled.cards} card and ${bundled.packs} pack images built into the app` : ''}. Photos stay on this device and aren't included in save backups.
        </p>
        <button className="btn btn-secondary w-full" disabled={!photoCount} onClick={() => askConfirm({ title: 'Remove all real photos?', body: 'Cards and packs go back to the illustrated designs.', confirmLabel: 'Remove', danger: true, onConfirm: () => void realImages.clearAll() })}>
          Remove all real photos
        </button>
      </div>

      <SectionTitle title="Install on iPhone" icon={Smartphone} />
      <div className="panel p-4 text-[13px] leading-relaxed text-ink-200">
        Open CARDVAULT in Safari, tap the <b>Share</b> button, then <b>Add to Home Screen</b>. Launch it from your home screen for a full-screen, offline-ready game.
      </div>

      <SectionTitle title="Danger Zone" icon={RotateCcw} />
      <div className="panel p-4">
        <p className="text-[12.5px] text-ink-300">Resetting deletes your {cards} cards, balance and progress and starts over with {GAME_CONFIG.startingBalance.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}. Consider downloading a backup first.</p>
        <button
          className="btn btn-danger mt-3 w-full"
          onClick={() =>
            askConfirm({
              title: 'Reset all progress?',
              body: 'This permanently erases your collection, balance, achievements and history on this device.',
              confirmLabel: 'Continue',
              danger: true,
              onConfirm: () =>
                setTimeout(
                  () =>
                    askConfirm({
                      title: 'Are you absolutely sure?',
                      body: `Your vault (${username}) cannot be recovered without a backup.`,
                      confirmLabel: 'Reset game',
                      danger: true,
                      onConfirm: () => game.resetGame(),
                    }),
                  150,
                ),
            })
          }
        >
          <RotateCcw size={16} /> Reset game
        </button>
      </div>

      <SectionTitle title="Credits" icon={Camera} />
      <button className="panel flex w-full items-center gap-3 p-4 text-left" onClick={() => navigate('/credits')}>
        <span className="flex-1 text-[13.5px] text-ink-100">Player photos ({Object.keys(PLAYER_PHOTOS).length}) and logos</span>
        <ChevronRight size={17} className="text-ink-400" />
      </button>

      <SectionTitle title="About" icon={Info} />
      <div className="panel p-4 text-[12px] leading-relaxed text-ink-400">
        CARDVAULT v1.0 · save schema v{SAVE_VERSION} · collector since {shortDate(createdAt)}.
        <br />
        A sports card collecting simulator. All currency, packs, NPC collectors, marketplace activity and grades are simulated. Card designs are illustrative and generated in-app; player photos are freely licensed images from Wikimedia Commons; team, league and brand logos are trademarks of their owners, used for identification (see Credits). Brand and player names are used for identification; CARDVAULT is not affiliated with or endorsed by any league, players association, card manufacturer or grading company.
      </div>

      <ImportSheet open={importOpen} onClose={() => setImportOpen(false)} />
    </Screen>
  );
}

function Toggle({ label, desc, on, onClick }: { label: string; desc: string; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3.5 text-left" role="switch" aria-checked={on}>
      <div className="min-w-0 flex-1">
        <div className="text-[14.5px] font-medium text-white">{label}</div>
        <div className="text-[12px] text-ink-400">{desc}</div>
      </div>
      <span className={cn('relative h-[30px] w-[50px] shrink-0 rounded-full transition', on ? 'bg-gold' : 'bg-white/15')}>
        <span className={cn('absolute top-[3px] h-6 w-6 rounded-full bg-white shadow transition-all', on ? 'left-[23px]' : 'left-[3px]')} />
      </span>
    </button>
  );
}

export function ImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const askConfirm = useUi((s) => s.askConfirm);
  const doImport = (t: string) =>
    askConfirm({
      title: 'Replace current progress?',
      body: 'Importing replaces the vault on this device with the backup.',
      confirmLabel: 'Import',
      danger: true,
      onConfirm: () => {
        if (game.importSave(t)) {
          setText('');
          onClose();
        }
      },
    });
  return (
    <Sheet open={open} onClose={onClose} title="Restore from backup" footer={<button className="btn btn-primary w-full" disabled={!text.trim()} onClick={() => doImport(text)}>Import pasted save</button>}>
      <button className="btn btn-secondary w-full" onClick={() => file.current?.click()}><Upload size={16} /> Choose backup file</button>
      <input
        ref={file}
        type="file"
        accept="application/json,.json,text/plain"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const t = await f.text();
          e.target.value = '';
          doImport(t);
        }}
      />
      <div className="label mb-1.5 mt-4">Or paste save data</div>
      <textarea className="input h-36 py-2 font-mono text-[12px]" placeholder='{"app":"cardvault",...}' value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoCapitalize="none" autoCorrect="off" />
    </Sheet>
  );
}
