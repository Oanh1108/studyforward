"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Loader2, Pencil, Plus, Trash2, UploadCloud, Video, X } from 'lucide-react';
import {
  libraryApi,
  type AdminPrompt,
  type AdminScenario,
  type ListeningLesson,
  type ListeningLessonForm,
  type PromptForm,
  type ScenarioForm,
} from '@/lib/libraryApi';
import { AUDIO_TYPES, FILE_TYPES } from '@/lib/courses/videos';
import { toast } from '@/lib/toastStore';
import { getCourseLanguage } from '@/lib/courseLanguage';
import { errorMessage } from '@/lib/errors';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { Select } from '@/components/ui/Select';

const input = 'w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[var(--brand)]/15';
const labelCls = 'mb-1 block text-xs font-bold text-[var(--text-primary)]';
const primary = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50';
const quiet = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50';
const iconBtn = 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const SCENARIO_LEVELS = ['A2', 'B1', 'B2'];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      {children}
    </label>
  );
}

/** A recording or file: picked from the computer (stored on Vercel Blob) or pasted as a link. */
function UploadField({
  label,
  value,
  onChange,
  kind,
  optional,
}: {
  label: string;
  value: string;
  onChange: (url: string, fileName?: string) => void;
  kind: 'audio' | 'file';
  optional?: boolean;
}) {
  const [percent, setPercent] = useState<number | null>(null);
  const [enabled, setEnabled] = useState(true);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => {
    fetch('/api/course-videos/upload').then((r) => r.json()).then((d) => setEnabled(d.enabled === true)).catch(() => setEnabled(false));
  }, []);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setPercent(0);
    try {
      const url = await (kind === 'audio' ? libraryApi.uploadAudio : libraryApi.uploadFile)(file, setPercent);
      onChange(url, file.name);
    } catch (e) {
      toast.error(errorMessage(e, 'Không tải lên được.'));
    } finally {
      setPercent(null);
      if (picker.current) picker.current.value = '';
    }
  };

  return (
    <div>
      <span className={labelCls}>
        {label} {optional && <span className="font-normal text-[var(--text-muted)]">(không bắt buộc)</span>}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <input className={`${input} min-w-0 flex-1`} value={value} placeholder="Dán link https://... hoặc tải file lên" onChange={(e) => onChange(e.target.value)} />
        <input ref={picker} type="file" hidden accept={(kind === 'audio' ? AUDIO_TYPES : FILE_TYPES).join(',')} onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" className={quiet} disabled={!enabled || percent !== null} onClick={() => picker.current?.click()} title={enabled ? undefined : 'Chưa cấu hình kho lưu file (BLOB_READ_WRITE_TOKEN)'}>
          {percent === null ? <UploadCloud className="h-4 w-4" /> : <Loader2 className="h-4 w-4 animate-spin" />}
          {percent === null ? 'Tải lên' : `${percent}%`}
        </button>
        {value && (
          <button type="button" className={iconBtn} aria-label="Bỏ file" onClick={() => onChange('')}>
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="space-y-4 rounded-2xl border border-[var(--brand)]/40 bg-[var(--bg-card)] p-4 md:p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-[var(--text-primary)]">{title}</h3>
        <button type="button" className={iconBtn} aria-label="Đóng" onClick={onClose}>
          <X className="h-4 w-4" />
        </button>
      </div>
      {children}
    </div>
  );
}

function useConfirm() {
  const [pending, setPending] = useState<{ text: string; run: () => Promise<void> } | null>(null);
  const [busy, setBusy] = useState(false);
  const dialog = (
    <AlertDialog
      isOpen={pending !== null}
      onClose={() => setPending(null)}
      isProcessing={busy}
      title="Xóa mục này?"
      description={pending?.text}
      onConfirm={async () => {
        setBusy(true);
        try {
          await pending?.run();
        } finally {
          setBusy(false);
          setPending(null);
        }
      }}
    />
  );
  return { ask: (text: string, run: () => Promise<void>) => setPending({ text, run }), dialog };
}

/** Loads a list once and offers a way to reload it. */
function useList<T>(load: () => Promise<T[]>) {
  const [items, setItems] = useState<T[] | null>(null);
  const reload = useCallback(() => {
    load().then(setItems).catch((e) => { toast.error(errorMessage(e, 'Không tải được danh sách.')); setItems([]); });
  }, [load]);
  useEffect(reload, [reload]);
  return { items, reload };
}

// ---------- Nghe chép ----------

const emptyLesson: ListeningLessonForm = { title: '', category: '', level: 'B1', description: '', audioUrl: '', transcript: '', fileUrl: null, fileName: null };

function ListeningSection() {
  const { items, reload } = useList(libraryApi.listeningLessons);
  const [editing, setEditing] = useState<{ id: number | null; form: ListeningLessonForm } | null>(null);
  const [saving, setSaving] = useState(false);
  const { ask, dialog } = useConfirm();

  const save = async () => {
    if (!editing) return;
    const { id, form } = editing;
    if (!form.title.trim()) return toast.error('Chưa đặt tên bài.');
    if (!/^https:\/\//i.test(form.audioUrl.trim())) return toast.error('Chưa có audio (link phải bắt đầu bằng https://).');
    setSaving(true);
    try {
      const old = id === null ? null : items?.find((l) => l.id === id);
      if (id === null) await libraryApi.createLesson(form);
      else await libraryApi.updateLesson(id, form);
      // a replaced upload is no longer used
      if (old?.audioUrl && old.audioUrl !== form.audioUrl) libraryApi.deleteUpload(old.audioUrl);
      if (old?.fileUrl && old.fileUrl !== form.fileUrl) libraryApi.deleteUpload(old.fileUrl);
      toast.success('Đã lưu bài nghe.');
      setEditing(null);
      reload();
    } catch (e) {
      toast.error(errorMessage(e, 'Không lưu được.'));
    } finally {
      setSaving(false);
    }
  };

  const set = (patch: Partial<ListeningLessonForm>) => setEditing((c) => c && { ...c, form: { ...c.form, ...patch } });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-secondary)]">Bài nghe chép của riêng bạn: audio, lời thoại (mỗi dòng một câu) và file đính kèm. Hiện ở Nghe chép → “Bài của giáo viên”.</p>
        <button type="button" className={primary} onClick={() => setEditing({ id: null, form: emptyLesson })}>
          <Plus className="h-4 w-4" /> Thêm bài nghe
        </button>
      </div>

      {editing && (
        <Panel title={editing.id === null ? 'Thêm bài nghe' : 'Sửa bài nghe'} onClose={() => setEditing(null)}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2"><Field label="Tên bài"><input className={input} value={editing.form.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} /></Field></div>
            <Field label="Trình độ">
              <Select value={editing.form.level} onChange={(v) => set({ level: String(v) })} options={LEVELS.map((l) => ({ value: l, label: l }))} />
            </Field>
            <div className="sm:col-span-3"><Field label="Nhóm (tùy chọn)"><input className={input} value={editing.form.category} maxLength={100} placeholder="Ví dụ: TOEIC Part 2, Giao tiếp hằng ngày" onChange={(e) => set({ category: e.target.value })} /></Field></div>
          </div>
          <Field label="Mô tả"><input className={input} value={editing.form.description} maxLength={2000} onChange={(e) => set({ description: e.target.value })} /></Field>
          <UploadField label="Audio" kind="audio" value={editing.form.audioUrl} onChange={(url) => set({ audioUrl: url })} />
          <Field label="Lời thoại (mỗi dòng một câu)">
            <textarea className={`${input} min-h-32`} value={editing.form.transcript} maxLength={60000} onChange={(e) => set({ transcript: e.target.value })} />
          </Field>
          <UploadField label="File đính kèm (PDF, Word, ...)" kind="file" optional value={editing.form.fileUrl ?? ''} onChange={(url, name) => set({ fileUrl: url || null, fileName: url ? name ?? editing.form.fileName : null })} />
          {editing.form.fileUrl && (
            <Field label="Tên hiển thị của file"><input className={input} value={editing.form.fileName ?? ''} maxLength={200} onChange={(e) => set({ fileName: e.target.value })} /></Field>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className={quiet} onClick={() => setEditing(null)}>Hủy</button>
            <button type="button" className={primary} disabled={saving} onClick={save}>{saving && <Loader2 className="h-4 w-4 animate-spin" />} Lưu</button>
          </div>
        </Panel>
      )}

      <ItemTable
        loading={items === null}
        empty="Chưa có bài nghe nào."
        rows={(items ?? []).map((l: ListeningLesson) => ({
          key: String(l.id),
          title: l.title,
          meta: [l.level, l.category, l.fileUrl ? 'có file' : ''].filter(Boolean).join(' · '),
          onEdit: () => setEditing({ id: l.id, form: { title: l.title, category: l.category, level: l.level, description: l.description, audioUrl: l.audioUrl, transcript: l.transcript, fileUrl: l.fileUrl, fileName: l.fileName } }),
          onDelete: () => ask(`Xóa bài “${l.title}” cùng audio và file đã tải lên?`, async () => {
            try {
              await libraryApi.removeLesson(l.id);
              libraryApi.deleteUpload(l.audioUrl);
              libraryApi.deleteUpload(l.fileUrl);
              toast.success('Đã xóa.');
              reload();
            } catch (e) {
              toast.error(errorMessage(e, 'Không xóa được.'));
            }
          }),
        }))}
      />
      {dialog}
    </section>
  );
}

// ---------- Luyện nói ----------

const emptyPrompt: PromptForm = { topic: '', level: 'B1', sentence: '', ipa: '', meaningVi: '', hint: '', audioUrl: '' };

function SpeakingSection() {
  const load = useCallback(() => libraryApi.adminPrompts(getCourseLanguage()), []);
  const { items, reload } = useList(load);
  const [topics, setTopics] = useState<string[]>([]);
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState<{ id: string | null; form: PromptForm } | null>(null);
  const [saving, setSaving] = useState(false);
  const { ask, dialog } = useConfirm();

  useEffect(() => {
    libraryApi.topics().then((t) => setTopics(t.map((x) => x.title))).catch(() => {});
  }, []);

  const set = (patch: Partial<PromptForm>) => setEditing((c) => c && { ...c, form: { ...c.form, ...patch } });

  const save = async () => {
    if (!editing) return;
    const { id, form } = editing;
    if (!form.topic) return toast.error('Chưa chọn chủ đề.');
    if (!form.sentence.trim()) return toast.error('Chưa nhập câu.');
    setSaving(true);
    try {
      const old = id === null ? null : items?.find((p) => p.id === id);
      if (id === null) await libraryApi.createPrompt(form);
      else await libraryApi.updatePrompt(id, form);
      if (old?.audioUrl && old.audioUrl !== form.audioUrl) libraryApi.deleteUpload(old.audioUrl);
      toast.success('Đã lưu câu luyện nói.');
      setEditing(null);
      reload();
    } catch (e) {
      toast.error(errorMessage(e, 'Không lưu được.'));
    } finally {
      setSaving(false);
    }
  };

  const shown = (items ?? []).filter((p) => !filter || p.topic === filter);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-secondary)]">Câu luyện nói tiếng Anh. Câu có sẵn khi xóa sẽ được ẩn (có thể khôi phục); câu bạn thêm sẽ bị xóa hẳn.</p>
        <div className="flex items-center gap-2">
          <div className="w-52"><Select value={filter} onChange={(v) => setFilter(String(v))} options={[{ value: '', label: 'Mọi chủ đề' }, ...topics.map((t) => ({ value: t, label: t }))]} /></div>
          <button type="button" className={primary} onClick={() => setEditing({ id: null, form: { ...emptyPrompt, topic: filter || topics[0] || '' } })}>
            <Plus className="h-4 w-4" /> Thêm câu
          </button>
        </div>
      </div>

      {editing && (
        <Panel title={editing.id === null ? 'Thêm câu luyện nói' : 'Sửa câu luyện nói'} onClose={() => setEditing(null)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Chủ đề"><Select value={editing.form.topic} onChange={(v) => set({ topic: String(v) })} options={topics.map((t) => ({ value: t, label: t }))} placeholder="Chọn chủ đề" /></Field>
            <Field label="Trình độ"><Select value={editing.form.level} onChange={(v) => set({ level: String(v) })} options={[...LEVELS, 'C2'].map((l) => ({ value: l, label: l }))} /></Field>
          </div>
          <Field label="Câu tiếng Anh"><textarea className={`${input} min-h-20`} maxLength={500} value={editing.form.sentence} onChange={(e) => set({ sentence: e.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Phiên âm IPA (tùy chọn)"><input className={input} maxLength={500} value={editing.form.ipa} onChange={(e) => set({ ipa: e.target.value })} /></Field>
            <Field label="Nghĩa tiếng Việt"><input className={input} maxLength={500} value={editing.form.meaningVi} onChange={(e) => set({ meaningVi: e.target.value })} /></Field>
          </div>
          <Field label="Gợi ý (tùy chọn)"><input className={input} maxLength={500} value={editing.form.hint} onChange={(e) => set({ hint: e.target.value })} /></Field>
          <UploadField label="Audio mẫu" kind="audio" optional value={editing.form.audioUrl} onChange={(url) => set({ audioUrl: url })} />
          <div className="flex justify-end gap-2">
            <button type="button" className={quiet} onClick={() => setEditing(null)}>Hủy</button>
            <button type="button" className={primary} disabled={saving} onClick={save}>{saving && <Loader2 className="h-4 w-4 animate-spin" />} Lưu</button>
          </div>
        </Panel>
      )}

      <ItemTable
        loading={items === null}
        empty="Chưa có câu nào."
        rows={shown.map((p: AdminPrompt) => ({
          key: p.id,
          title: p.sentence,
          meta: [p.topic, p.level, p.audioUrl ? 'có audio' : '', p.disabled ? 'đang ẩn' : ''].filter(Boolean).join(' · '),
          muted: p.disabled,
          onEdit: () => setEditing({ id: p.id, form: { topic: p.topic, level: p.level, sentence: p.sentence, ipa: p.ipa, meaningVi: p.meaningVi, hint: p.hint, audioUrl: p.audioUrl ?? '', disabled: p.disabled } }),
          onDelete: p.disabled
            ? async () => {
                try {
                  await libraryApi.updatePrompt(p.id, { topic: p.topic, level: p.level, sentence: p.sentence, ipa: p.ipa, meaningVi: p.meaningVi, hint: p.hint, audioUrl: p.audioUrl ?? '', disabled: false });
                  toast.success('Đã khôi phục câu.');
                  reload();
                } catch (e) {
                  toast.error(errorMessage(e, 'Không khôi phục được.'));
                }
              }
            : () => ask(`Xóa câu “${p.sentence.slice(0, 80)}”?`, async () => {
                try {
                  await libraryApi.removePrompt(p.id);
                  libraryApi.deleteUpload(p.audioUrl);
                  toast.success('Đã xóa.');
                  reload();
                } catch (e) {
                  toast.error(errorMessage(e, 'Không xóa được.'));
                }
              }),
          deleteLabel: p.disabled ? 'Khôi phục' : undefined,
        }))}
      />
      {dialog}
    </section>
  );
}

// ---------- Giao tiếp ----------

const emptyScenario: ScenarioForm = { tag: '', title: '', description: '', level: 'A2', roleLabel: '', aiRole: '', userRole: '', setting: '', goals: ['', '', ''] };

function ScenarioSection() {
  const { items, reload } = useList(libraryApi.adminScenarios);
  const [editing, setEditing] = useState<{ id: string | null; form: ScenarioForm } | null>(null);
  const [saving, setSaving] = useState(false);
  const { ask, dialog } = useConfirm();
  const set = (patch: Partial<ScenarioForm>) => setEditing((c) => c && { ...c, form: { ...c.form, ...patch } });

  const save = async () => {
    if (!editing) return;
    const { id, form } = editing;
    setSaving(true);
    try {
      if (id === null) await libraryApi.createScenario(form);
      else await libraryApi.updateScenario(id, form);
      toast.success('Đã lưu tình huống.');
      setEditing(null);
      reload();
    } catch (e) {
      toast.error(errorMessage(e, 'Không lưu được.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-secondary)]">Thêm tình huống hội thoại AI mới (8 tình huống có sẵn nằm trong mã nguồn, không sửa ở đây). Người học thấy ngay ở Giao tiếp.</p>
        <button type="button" className={primary} onClick={() => setEditing({ id: null, form: emptyScenario })}>
          <Plus className="h-4 w-4" /> Thêm tình huống
        </button>
      </div>

      {editing && (
        <Panel title={editing.id === null ? 'Thêm tình huống' : 'Sửa tình huống'} onClose={() => setEditing(null)}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Tên tiếng Anh"><input className={input} maxLength={100} placeholder="At the bank" value={editing.form.tag} onChange={(e) => set({ tag: e.target.value })} /></Field>
            <Field label="Tên tiếng Việt"><input className={input} maxLength={100} placeholder="Ngân hàng" value={editing.form.title} onChange={(e) => set({ title: e.target.value })} /></Field>
            <Field label="Trình độ"><Select value={editing.form.level} onChange={(v) => set({ level: String(v) as ScenarioForm['level'] })} options={SCENARIO_LEVELS.map((l) => ({ value: l, label: l }))} /></Field>
          </div>
          <Field label="Mô tả ngắn"><input className={input} maxLength={300} value={editing.form.description} onChange={(e) => set({ description: e.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Vai của AI (tiếng Việt, hiện cho người học)"><input className={input} maxLength={100} placeholder="Nhân viên ngân hàng" value={editing.form.roleLabel} onChange={(e) => set({ roleLabel: e.target.value })} /></Field>
            <Field label="Vai của AI (tiếng Anh, chỉ dẫn cho AI)"><input className={input} maxLength={300} placeholder="A friendly bank teller at a busy branch" value={editing.form.aiRole} onChange={(e) => set({ aiRole: e.target.value })} /></Field>
            <Field label="Vai của người học (tiếng Anh)"><input className={input} maxLength={300} placeholder="A customer opening an account" value={editing.form.userRole} onChange={(e) => set({ userRole: e.target.value })} /></Field>
            <Field label="Bối cảnh (tiếng Anh)"><input className={input} maxLength={300} placeholder="Bank counter" value={editing.form.setting} onChange={(e) => set({ setting: e.target.value })} /></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Field key={i} label={`Mục tiêu ${i + 1}`}>
                <input className={input} maxLength={150} value={editing.form.goals[i]} onChange={(e) => set({ goals: editing.form.goals.map((g, j) => (j === i ? e.target.value : g)) as ScenarioForm['goals'] })} />
              </Field>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className={quiet} onClick={() => setEditing(null)}>Hủy</button>
            <button type="button" className={primary} disabled={saving} onClick={save}>{saving && <Loader2 className="h-4 w-4 animate-spin" />} Lưu</button>
          </div>
        </Panel>
      )}

      <ItemTable
        loading={items === null}
        empty="Chưa có tình huống tự thêm."
        rows={(items ?? []).map((s: AdminScenario) => ({
          key: String(s.id),
          title: `${s.title} (${s.tag})`,
          meta: `${s.level} · AI vào vai ${s.roleLabel}`,
          onEdit: () => setEditing({ id: `c-${s.id}`, form: { tag: s.tag, title: s.title, description: s.description, level: s.level, roleLabel: s.roleLabel, aiRole: s.aiRole, userRole: s.userRole, setting: s.setting, goals: s.goals } }),
          onDelete: () => ask(`Xóa tình huống “${s.title}”? Các cuộc trò chuyện đang dở của người học với tình huống này sẽ không tiếp tục được.`, async () => {
            try {
              await libraryApi.removeScenario(`c-${s.id}`);
              toast.success('Đã xóa.');
              reload();
            } catch (e) {
              toast.error(errorMessage(e, 'Không xóa được.'));
            }
          }),
        }))}
      />
      {dialog}
    </section>
  );
}

// ---------- shared list ----------

interface Row {
  key: string;
  title: string;
  meta: string;
  muted?: boolean;
  onEdit: () => void;
  onDelete: () => void | Promise<void>;
  deleteLabel?: string;
}

function ItemTable({ rows, loading, empty }: { rows: Row[]; loading: boolean; empty: string }) {
  if (loading) return <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" /></div>;
  if (rows.length === 0) return <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--text-muted)]">{empty}</p>;
  return (
    <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]">
      {rows.map((r) => (
        <li key={r.key} className={`flex items-center gap-3 px-4 py-3 ${r.muted ? 'opacity-55' : ''}`}>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-[var(--text-primary)]">{r.title}</p>
            <p className="truncate text-xs text-[var(--text-muted)]">{r.meta}</p>
          </div>
          <button type="button" className={iconBtn} aria-label="Sửa" onClick={r.onEdit}><Pencil className="h-4 w-4" /></button>
          {r.deleteLabel ? (
            <button type="button" className="rounded-lg px-2 py-1 text-xs font-bold text-[var(--brand-text)] hover:bg-[var(--bg-subtle)]" onClick={r.onDelete}>{r.deleteLabel}</button>
          ) : (
            <button type="button" className={`${iconBtn} hover:text-red-500`} aria-label="Xóa" onClick={r.onDelete}><Trash2 className="h-4 w-4" /></button>
          )}
        </li>
      ))}
    </ul>
  );
}

// ---------- the tab ----------

const SECTIONS = [
  { id: 'listening', label: 'Nghe chép' },
  { id: 'speaking', label: 'Luyện nói' },
  { id: 'communication', label: 'Giao tiếp' },
  { id: 'video', label: 'Video' },
] as const;

/** The admin's place to add, edit and delete what learners practise with. */
export function AdminContentManager() {
  const [section, setSection] = useState<(typeof SECTIONS)[number]['id']>('listening');
  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Loại nội dung" className="inline-flex gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={section === s.id}
            onClick={() => setSection(s.id)}
            className={`min-h-9 rounded-full px-4 text-sm font-semibold ${section === s.id ? 'bg-[var(--brand)] text-[var(--text-inverse)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      {section === 'listening' && <ListeningSection />}
      {section === 'speaking' && <SpeakingSection />}
      {section === 'communication' && <ScenarioSection />}
      {section === 'video' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 text-sm text-[var(--text-secondary)]">
          <p>Video khóa học (YouTube, file tải lên hoặc link) được thêm, sửa, xóa trực tiếp ở trang Video: nút thêm và sửa hiện cho tài khoản quản trị.</p>
          <Link href="/courses" className={`${primary} mt-3`}><Video className="h-4 w-4" /> Mở trang Video</Link>
        </div>
      )}
    </div>
  );
}
