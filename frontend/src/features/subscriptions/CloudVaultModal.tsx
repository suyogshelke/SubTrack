import { useEffect, useState, type ChangeEvent } from 'react';
import { Cloud, ExternalLink, FileCheck2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
  apiListStorageUploads,
  apiUploadToNeonStorage,
  type StoredObjectItem,
} from '@/services/subtrackApi';
import { useWorkspaceStore } from '@/store/workspaceStore';

export function CloudVaultModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const backendMode = useWorkspaceStore((s) => s.session.backendMode);
  const pushToast = useWorkspaceStore((s) => s.pushToast);

  const [objects, setObjects] = useState<StoredObjectItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadObjects = async () => {
    if (!backendMode) return;
    setLoading(true);
    try {
      setObjects(await apiListStorageUploads());
    } catch (err) {
      pushToast({
        title: 'Unable to load Neon Storage bucket',
        description: err instanceof Error ? err.message : 'Check API connection',
        variant: 'warning',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && backendMode) {
      void loadObjects();
    }
  }, [open, backendMode]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!backendMode) {
      pushToast({
        title: 'Sign in with Live API to upload to Neon Object Storage',
        variant: 'warning',
      });
      return;
    }

    setLoading(true);
    try {
      const uploaded = await apiUploadToNeonStorage(file);
      setObjects((prev) => [uploaded, ...prev]);
      pushToast({ title: `Uploaded ${uploaded.fileName} to Neon Object Storage`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Storage error',
        variant: 'danger',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Receipt & Statement Vault (Neon Object Storage)"
      subtitle="Stored in private S3-compatible bucket 'uploads' scoped per user with 1-hour presigned URLs."
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 px-4 py-2 text-xs font-semibold text-[var(--accent-highlight)] hover:bg-[var(--accent-primary)]/25">
            <Upload className="h-3.5 w-3.5" />
            Upload Invoice / CSV (PDF, PNG, JPG, CSV)
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.csv,.txt"
              className="hidden"
              onChange={handleUpload}
              disabled={loading}
            />
          </label>
          <Badge variant={backendMode ? 'teal' : 'default'}>
            {backendMode ? 'Bucket: uploads' : 'Offline Preview'}
          </Badge>
        </div>

        {!backendMode ? (
          <div className="rounded-2xl border border-[var(--glass-border)] p-5 text-center text-xs text-[var(--text-secondary)]">
            Connect to the live Spring Boot backend (`VITE_API_URL`) and sign in to upload and
            retrieve private receipts from Neon Object Storage.
          </div>
        ) : loading && objects.length === 0 ? (
          <div className="py-6 text-center text-xs text-[var(--text-secondary)]">
            Loading objects from Neon S3 bucket...
          </div>
        ) : objects.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[var(--glass-border)] p-6 text-center text-xs text-[var(--text-secondary)]">
            <Cloud className="h-6 w-6 text-[var(--accent-primary)]" />
            No receipts or statement backups uploaded yet.
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {objects.map((obj) => (
              <div
                key={obj.key}
                className="flex items-center justify-between rounded-2xl border border-[var(--glass-border)] p-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileCheck2 className="h-4 w-4 shrink-0 text-[var(--accent-secondary)]" />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{obj.fileName}</div>
                    <div className="font-numeric text-[10px] text-[var(--text-muted)]">
                      {Math.max(1, Math.round(obj.sizeBytes / 1024))} KB
                    </div>
                  </div>
                </div>
                <a
                  href={obj.presignedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--glass-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)] hover:bg-[var(--glass-surface)]"
                >
                  Open
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end border-t border-[var(--glass-border)] pt-3">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}

