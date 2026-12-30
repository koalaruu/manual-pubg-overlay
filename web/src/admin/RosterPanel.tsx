import { useState } from 'react';
import { MAX_TEAMS, type MatchState, type RosterTeam } from '../../../shared/types.ts';
import { api } from '../lib/api.ts';
import { exportTeams, readExcel } from '../lib/excel.ts';
import { parseTeams } from '../lib/excel-parse.ts';
import { BulkAddTeamsDialog } from './BulkAddTeamsDialog.tsx';
import { attempt, toast } from './toast.tsx';
import { Button, ExcelButton, inputClass, Panel } from './ui.tsx';

export function RosterPanel({ title, match, hasRounds }: { title: string; match: MatchState; hasRounds: boolean }) {
  const saved: RosterTeam[] = match.teams
    .map(({ teamNo, name, logoUrl }) => ({ teamNo, name, logoUrl }))
    .sort((a, b) => a.teamNo - b.teamNo);
  // Null while there is nothing unsaved, so changes from elsewhere show up.
  const [draft, setDraft] = useState<RosterTeam[] | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const teams = draft ?? saved;
  const locked = match.phase !== 'idle';

  const edit = (teamNo: number, change: Partial<RosterTeam>) =>
    setDraft((current) => (current ?? saved).map((t) => (t.teamNo === teamNo ? { ...t, ...change } : t)));

  const add = () => {
    const used = new Set(teams.map((t) => t.teamNo));
    let slot = 1;
    while (used.has(slot)) slot += 1;
    setDraft([...teams, { teamNo: slot, name: `TEAM ${String(slot).padStart(2, '0')}`, logoUrl: null }].sort((a, b) => a.teamNo - b.teamNo));
  };

  const uploadLogo = (teamNo: number, file: File) =>
    void attempt(async () => edit(teamNo, { logoUrl: await api.uploadLogo(teamNo, await toSmallPng(file)) }));

  const importTeams = (file: File) =>
    void attempt(async () => {
      const next = parseTeams(await readExcel(file), teams);
      setDraft(next);
      toast.success(`${next.length} tim terbaca`, 'Periksa daftarnya, lalu klik Simpan.');
    });

  const save = async () => {
    if (await attempt(() => api.setRoster(teams), 'Daftar tim tersimpan')) setDraft(null);
  };

  return (
    <Panel
      title={`Daftar tim (${teams.length} / ${MAX_TEAMS})`}
      actions={
        <>
          <Button disabled={locked} onClick={() => setBulkOpen(true)}>⚡ Tempel daftar</Button>
          <ExcelButton label="Impor Excel" disabled={locked} title={locked ? 'Reset match dulu' : undefined} onFile={importTeams} />
          <Button title="Bisa diisi ulang lalu diimpor lagi" onClick={() => void attempt(() => exportTeams(title, teams))}>Ekspor Excel</Button>
          <Button disabled={locked || teams.length >= MAX_TEAMS} onClick={add}>+ Tim</Button>
          {draft && <Button onClick={() => setDraft(null)}>Batalkan</Button>}
          <Button variant="go" disabled={!draft} onClick={() => void save()}>Simpan</Button>
        </>
      }
    >
      {locked && <p className="mb-3 text-sm text-muted-foreground">Selama match, hanya nama dan logo yang bisa diubah. Reset match untuk menambah atau menghapus slot.</p>}
      {hasRounds && !locked && <p className="mb-3 text-sm text-amber-300">Poin ronde tersimpan per nomor slot. Kalau tim di sebuah slot diganti, poin lama ikut ke tim baru. Untuk event lain, buat event baru dulu.</p>}
      <BulkAddTeamsDialog open={bulkOpen} teams={teams} onCancel={() => setBulkOpen(false)} onApply={(next) => { setDraft(next); setBulkOpen(false); }} />
      <div className="grid gap-2 sm:grid-cols-2">
        {teams.map((team) => (
          <div key={team.teamNo} className="flex items-center gap-2 rounded-lg border border-border bg-muted p-2">
            <span className="w-6 text-center font-mono text-xs text-muted-foreground">{team.teamNo}</span>
            <label className="flex size-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-border bg-background text-[9px] text-muted-foreground focus-within:ring-1 focus-within:ring-primary" title="Pilih logo">
              {team.logoUrl ? <img src={team.logoUrl} alt="" className="size-full object-contain" /> : 'LOGO'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                aria-label={`Logo tim ${team.teamNo}`}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadLogo(team.teamNo, file);
                  e.target.value = '';
                }}
              />
            </label>
            <input className={`${inputClass} min-w-0 flex-1`} maxLength={24} aria-label={`Nama tim ${team.teamNo}`} value={team.name} onChange={(e) => edit(team.teamNo, { name: e.target.value })} />
            {team.logoUrl && <Button title="Hapus logo" aria-label={`Hapus logo tim ${team.teamNo}`} onClick={() => edit(team.teamNo, { logoUrl: null })}>⌫</Button>}
            <Button variant="danger" disabled={locked} aria-label={`Hapus tim ${team.teamNo}`} onClick={() => setDraft(teams.filter((t) => t.teamNo !== team.teamNo))}>✕</Button>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** Logos are shown small, so 256 px keeps the overlay light. */
async function toSmallPng(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error('File ini tidak bisa dibaca sebagai gambar.');
    });
    const width = image.naturalWidth || 256;
    const height = image.naturalHeight || 256;
    const scale = Math.min(1, 256 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
