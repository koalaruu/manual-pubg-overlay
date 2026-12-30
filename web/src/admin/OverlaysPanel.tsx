import { useState } from 'react';
import type { AppState, OverlayId } from '../../../shared/types.ts';
import { api } from '../lib/api.ts';
import { OverlayExportModal } from './OverlayExportModal.tsx';
import { attempt, toast } from './toast.tsx';
import { Button } from './ui.tsx';

const OVERLAYS: { id: OverlayId; title: string; about: string; modes?: string }[] = [
  { id: 'leaderboard', title: 'Leaderboard', about: 'Klasemen di sisi kanan selama match. Pop-up eliminasi ikut muncul di sini.' },
  { id: 'top4', title: 'Top 4', about: 'Banner tim yang masih hidup, untuk zona akhir.' },
  { id: 'elimination', title: 'Pop-up eliminasi', about: 'Muncul otomatis saat tim gugur. Pakai URL ini hanya kalau leaderboard tidak dipasang, supaya tidak dobel.' },
  { id: 'wwcd', title: 'WWCD', about: 'Layar juara untuk tim terakhir yang bertahan.' },
  { id: 'postgame', title: 'Postgame', about: 'Hasil match, dua kolom.', modes: 'Tambahkan ?mode=series untuk total semua ronde.' },
  { id: 'recap', title: 'Recap', about: 'Rincian poin tiap ronde.', modes: 'Tambahkan ?mode=r1 (r2, r3, ...) atau ?mode=totals.' },
];

export function OverlaysPanel({ state }: { state: AppState }) {
  const [exporting, setExporting] = useState<OverlayId | null>(null);

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('URL disalin', url);
    } catch {
      toast.error('Gagal menyalin, salin manual:', url);
    }
  };

  return (
    <>
      {exporting && <OverlayExportModal type={exporting} state={state} onClose={() => setExporting(null)} />}
      <p className="text-sm text-muted-foreground">
        Di OBS, tambahkan <strong className="text-foreground">Browser Source</strong> ukuran 1920 × 1080 dengan URL overlay.
      </p>
      {OVERLAYS.map(({ id, title, about, modes }) => {
        const visible = state.overlays[id];
        const url = `${window.location.origin}/overlay/${id}`;
        return (
          <section key={id} className={`rounded-xl border bg-card p-4 ${visible ? 'border-primary/60' : 'border-border'}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 basis-72">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  {title}
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${visible ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-500/20 text-zinc-400'}`}>
                    {id === 'elimination' ? (visible ? 'AKTIF' : 'MATI') : visible ? 'ON AIR' : 'OFF AIR'}
                  </span>
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">{about} {modes}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant={visible ? 'danger' : 'go'} onClick={() => void attempt(() => api.setOverlays({ [id]: !visible }))}>
                  {id === 'elimination' ? (visible ? 'Matikan' : 'Nyalakan') : visible ? 'Sembunyikan' : 'Tampilkan'}
                </Button>
                {id === 'elimination' ? (
                  <Button onClick={() => void attempt(api.testElimination, 'Pop-up test dikirim')}>Test</Button>
                ) : (
                  <Button disabled={id === 'wwcd' && !state.match.teams.some((t) => t.placement === 1)} onClick={() => setExporting(id)}>Export PNG</Button>
                )}
                <Button onClick={() => void copy(url)}>Salin URL</Button>
                <a href={url} target="_blank" rel="noreferrer" className="rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs font-bold hover:bg-accent">Buka</a>
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}
