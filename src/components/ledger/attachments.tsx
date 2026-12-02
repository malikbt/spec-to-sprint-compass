import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Camera, FileText, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { newId } from "@/lib/ledger";

const MAX = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "application/pdf"];

export interface UploadedFile { path: string; file_name: string; mime_type: string; size_bytes: number }

/** Shrinks photos (longest side ≤ 2200 px, JPEG) until they fit under 5 MB while staying legible. */
async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= 1.5 * 1024 * 1024) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  for (const q of [0.85, 0.75, 0.65, 0.55]) {
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= MAX) return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  }
  return file;
}

/** Uploads new files into the user's own folder. The server checks the files exist before linking them to a record. */
export async function uploadFiles(files: File[], userId: string): Promise<UploadedFile[]> {
  const out: UploadedFile[] = [];
  for (const f of files) {
    const ext = f.type === "application/pdf" ? "pdf" : f.type === "image/png" ? "png" : "jpg";
    const path = `${userId}/${newId()}.${ext}`;
    const { error } = await supabase.storage.from("attachments").upload(path, f, { contentType: f.type, upsert: false });
    if (error) throw new Error("attachment_upload");
    out.push({ path, file_name: f.name, mime_type: f.type, size_bytes: f.size });
  }
  return out;
}

/** Picks files (camera or file picker). Photos are compressed; type and size are checked before upload. */
export function FilePicker({ files, onChange, disabled }: { files: File[]; onChange: (f: File[]) => void; disabled?: boolean }) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  async function add(list: FileList | null) {
    if (!list) return;
    const next = [...files];
    for (const raw of Array.from(list)) {
      if (!TYPES.includes(raw.type)) { toast.error(t("err_file_type")); continue; }
      const f = await compressImage(raw);
      if (f.size > MAX) { toast.error(t("err_file_too_large")); continue; }
      next.push(f);
    }
    onChange(next);
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => fileRef.current?.click()}><Paperclip className="size-4" />{t("addFile")}</Button>
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => camRef.current?.click()}><Camera className="size-4" />{t("takePhoto")}</Button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,application/pdf" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </div>
      <p className="text-xs text-muted-foreground">{t("attachmentRules")}</p>
      {files.length > 0 && (
        <ul className="space-y-1 text-sm">
          {files.map((f, i) => (
            <li key={i} className="flex items-center justify-between gap-2 rounded border px-2 py-1">
              <span className="truncate"><FileText className="me-1 inline size-4" />{f.name} · {(f.size / 1024).toFixed(0)} KB</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => onChange(files.filter((_, j) => j !== i))} aria-label={t("removeFile")}><X className="size-4" /></Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export interface AttachmentRow { id: string; storage_path: string; file_name: string; mime_type: string; size_bytes: number; created_at: string; superseded_at: string | null }

export function useAttachments(entityType: "purchase" | "payment", entityId: string) {
  return useQuery({
    queryKey: [entityType, entityId, "attachments"],
    queryFn: async (): Promise<AttachmentRow[]> => {
      const { data, error } = await supabase.from("attachments").select("id, storage_path, file_name, mime_type, size_bytes, created_at, superseded_at")
        .eq("entity_type", entityType).eq("entity_id", entityId).order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Lists saved attachments. Superseded ones (replaced through a correction) stay listed, struck through. */
export function AttachmentList({ rows, removable, removed, onToggle }: { rows: AttachmentRow[]; removable?: boolean; removed?: string[]; onToggle?: (id: string) => void }) {
  const { t } = useI18n();
  async function open(path: string) {
    const { data } = await supabase.storage.from("attachments").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener");
  }
  if (!rows.length) return null;
  return (
    <ul className="space-y-1 text-sm">
      {rows.map((a) => {
        const gone = !!a.superseded_at || removed?.includes(a.id);
        return (
          <li key={a.id} className="flex items-center justify-between gap-2 rounded border px-2 py-1">
            <Button variant="link" type="button" className={`min-w-0 truncate text-start ${gone ? "text-muted-foreground line-through" : ""}`} onClick={() => open(a.storage_path)}>
              <FileText className="me-1 inline size-4" />{a.file_name}
            </Button>
            {removable && !a.superseded_at && (
              <Button type="button" variant="ghost" size="sm" onClick={() => onToggle?.(a.id)}>{removed?.includes(a.id) ? t("cancel") : t("removeFile")}</Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
