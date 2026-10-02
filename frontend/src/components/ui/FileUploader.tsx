import React, { useRef, useState, type DragEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CircleCheckIcon, CircleXIcon, FileTextIcon, RotateCwIcon, UploadIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useFileUpload, type UploadFn } from '../../hooks/useFileUpload';
import { cn } from '../../utils/cn';
import { formatFileSize } from '../../utils/format';
import { Button } from './Button';
import { ProgressBar } from './ProgressBar';

interface FileUploaderProps {
  title: string;
  description?: string;
  accept: string[];
  maxSizeMB?: number;
  uploadFn: UploadFn;
  onUploaded?: (file: File) => void;
  onRemoved?: () => void;
  className?: string;
}

export function FileUploader({ title, description, accept, maxSizeMB = 50, uploadFn, onUploaded, onRemoved, className }: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const { file, progress, status, error, upload, reset } = useFileUpload(uploadFn);

  const handleFile = async (next: File | undefined) => {
    if (!next) return;
    const ext = next.name.split('.').pop()?.toLowerCase() ?? '';
    if (!accept.includes(ext)) {
      const message = `${next.name} isn't supported. Use ${accept.map((a) => a.toUpperCase()).join(', ')}.`;
      setValidationError(message);
      toast.error('Unsupported file type', { description: message });
      return;
    }
    if (next.size > maxSizeMB * 1024 * 1024) {
      const message = `Files must be under ${maxSizeMB} MB.`;
      setValidationError(message);
      toast.error('File too large', { description: message });
      return;
    }
    setValidationError(null);
    await upload(next);
    onUploaded?.(next);
    toast.success('Upload complete', { description: next.name });
  };

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    void handleFile(e.dataTransfer.files[0]);
  };

  const remove = () => {
    reset();
    onRemoved?.();
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className={className}>
      <AnimatePresence mode="wait" initial={false}>
        {status === 'idle' ?
        <motion.label
          key="drop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors duration-150 focus-within:border-accent',
            dragging ? 'border-accent bg-accent-soft/60' : 'border-line-strong bg-canvas hover:border-accent/60 hover:bg-accent-soft/30',
            validationError && 'border-danger/50'
          )}>
          
            <span className={cn('flex h-11 w-11 items-center justify-center rounded-full border bg-surface transition-colors', dragging ? 'border-accent text-accent' : 'border-line text-ink-soft')}>
              <UploadIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="mt-4 text-sm font-semibold text-ink">{title}</span>
            <span className="mt-1 text-[13px] text-ink-muted">
              {description ?? 'Drag and drop, or'} <span className="font-medium text-accent underline-offset-2 hover:underline">browse files</span>
            </span>
            <span className="mt-3 text-xs text-ink-muted">
              {accept.map((a) => a.toUpperCase()).join(' · ')} — up to {maxSizeMB} MB
            </span>
            {validationError && <span className="mt-3 text-xs font-medium text-danger" role="alert">{validationError}</span>}
            <input
            ref={inputRef}
            type="file"
            className="sr-only"
            accept={accept.map((a) => `.${a}`).join(',')}
            onChange={(e) => void handleFile(e.target.files?.[0])} />
          
          </motion.label> :

        <motion.div
          key="file"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className={cn(
            'rounded-xl border bg-surface p-4',
            status === 'error' ? 'border-danger/30' : status === 'success' ? 'border-success/30' : 'border-line'
          )}>
          
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-subtle text-ink-soft">
                <FileTextIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{file?.name}</p>
                <p className="text-xs text-ink-muted">
                  {file && formatFileSize(file.size)}
                  {status === 'uploading' && ` · Uploading ${progress}%`}
                  {status === 'success' && ' · Uploaded'}
                  {status === 'error' && ` · ${error}`}
                </p>
              </div>
              {status === 'success' && <CircleCheckIcon className="h-5 w-5 text-success" aria-label="Uploaded" />}
              {status === 'error' && <CircleXIcon className="h-5 w-5 text-danger" aria-label="Failed" />}
              {status === 'error' && file &&
            <Button size="sm" variant="secondary" onClick={() => void upload(file)} leftIcon={<RotateCwIcon className="h-3.5 w-3.5" />}>
                  Retry
                </Button>
            }
              {status !== 'uploading' &&
            <Button size="icon-sm" variant="ghost" onClick={remove} aria-label="Remove file">
                  <XIcon className="h-4 w-4" />
                </Button>
            }
            </div>
            {status === 'uploading' && <ProgressBar value={progress} className="mt-3" size="sm" label="Upload progress" />}
          </motion.div>
        }
      </AnimatePresence>
    </div>);

}