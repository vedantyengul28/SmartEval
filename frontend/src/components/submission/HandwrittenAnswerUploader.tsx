import React from 'react';
import { CircleCheckIcon } from 'lucide-react';
import { submissionApi } from '../../services/submissionApi';
import { FileUploader } from '../ui/FileUploader';

interface HandwrittenAnswerUploaderProps {
  fileName?: string;
  onUploaded: (fileName: string | undefined) => void;
}

const tips = ['Write your roll number at the top of every page.', 'Scan in good light, flat and uncropped.', 'Combine multiple pages into one PDF if you can.'];

export function HandwrittenAnswerUploader({ fileName, onUploaded }: HandwrittenAnswerUploaderProps) {
  return (
    <div className="space-y-4">
      {fileName &&
      <p className="flex items-center gap-2 rounded-lg border border-success/25 bg-success-soft px-3 py-2 text-[13px] text-success">
          <CircleCheckIcon className="h-4 w-4" aria-hidden="true" />
          {fileName} is attached to this answer. Upload again to replace it.
        </p>
      }
      <FileUploader
        title="Upload your handwritten answer sheet"
        accept={['pdf', 'png', 'jpg', 'jpeg']}
        maxSizeMB={25}
        uploadFn={submissionApi.uploadAnswerSheet}
        onUploaded={(file) => onUploaded(file.name)}
        onRemoved={() => onUploaded(undefined)} />
      
      <ul className="space-y-1.5 text-[13px] text-ink-muted">
        {tips.map((tip) =>
        <li key={tip} className="flex gap-2">
            <span aria-hidden="true">·</span>
            {tip}
          </li>
        )}
      </ul>
    </div>);

}