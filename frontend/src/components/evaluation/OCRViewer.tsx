import React, { useState } from 'react';
import { TriangleAlertIcon, ZoomInIcon, ZoomOutIcon } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Tooltip } from '../ui/Tooltip';

type ViewMode = 'compare' | 'scan' | 'text';

interface OCRViewerProps {
  pages: string[];
  ocrText?: string;
  confidence?: number;
}

const ZOOMS = [100, 150, 200];

/** Compare the original scanned page with the OCR-extracted text. */
export function OCRViewer({ pages, ocrText, confidence }: OCRViewerProps) {
  const [mode, setMode] = useState<ViewMode>('compare');
  const [zoomIndex, setZoomIndex] = useState(0);
  const [page, setPage] = useState(0);
  const lowConfidence = confidence !== undefined && confidence < 0.8;
  const zoom = ZOOMS[zoomIndex];

  const scan =
  <div className="relative min-h-[320px] overflow-auto rounded-lg border border-line bg-subtle" style={{ maxHeight: 560 }}>
      <img
      src={pages[page]}
      alt={`Scanned answer sheet, page ${page + 1}`}
      className="block max-w-none origin-top-left"
      style={{ width: `${zoom}%` }} />
    
    </div>;


  const text =
  <div className="min-h-[320px] overflow-auto rounded-lg border border-line bg-surface p-4" style={{ maxHeight: 560 }}>
      {ocrText ?
    <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-ink">{ocrText}</p> :

    <p className="text-sm text-ink-muted">No text has been extracted from this page yet.</p>
    }
    </div>;


  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          label="Scan view"
          value={mode}
          onChange={setMode}
          options={[
          { value: 'compare', label: 'Compare' },
          { value: 'scan', label: 'Original scan' },
          { value: 'text', label: 'OCR text' }]
          } />
        
        <div className="flex items-center gap-1">
          {confidence !== undefined && <Badge tone={lowConfidence ? 'warning' : 'success'}>OCR {Math.round(confidence * 100)}%</Badge>}
          {mode !== 'text' &&
          <>
              <Tooltip label="Zoom out">
                <Button size="icon-sm" variant="ghost" onClick={() => setZoomIndex((z) => Math.max(0, z - 1))} disabled={zoomIndex === 0} aria-label="Zoom out">
                  <ZoomOutIcon className="h-4 w-4" />
                </Button>
              </Tooltip>
              <span className="tabular w-10 text-center text-xs text-ink-muted">{zoom}%</span>
              <Tooltip label="Zoom in">
                <Button size="icon-sm" variant="ghost" onClick={() => setZoomIndex((z) => Math.min(ZOOMS.length - 1, z + 1))} disabled={zoomIndex === ZOOMS.length - 1} aria-label="Zoom in">
                  <ZoomInIcon className="h-4 w-4" />
                </Button>
              </Tooltip>
            </>
          }
        </div>
      </div>

      {lowConfidence &&
      <p className="mb-3 flex items-start gap-2 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-[13px] text-warning">
          <TriangleAlertIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Low OCR confidence — check the extracted text against the original scan before relying on the AI score.
        </p>
      }

      <div className={cn(mode === 'compare' ? 'grid gap-3 sm:grid-cols-2' : '')}>
        {(mode === 'compare' || mode === 'scan') && scan}
        {(mode === 'compare' || mode === 'text') && text}
      </div>

      {pages.length > 1 &&
      <div className="mt-3 flex items-center justify-center gap-1">
          {pages.map((_, i) =>
        <button
          key={i}
          type="button"
          onClick={() => setPage(i)}
          aria-label={`Page ${i + 1}`}
          aria-current={i === page}
          className={cn('h-7 w-7 rounded-md text-xs font-medium', i === page ? 'bg-navy-900 text-white' : 'text-ink-muted hover:bg-subtle')}>
          
              {i + 1}
            </button>
        )}
        </div>
      }
      <p className="mt-2 text-[11px] text-ink-muted">Page {page + 1} of {pages.length} · extracted with TrOCR</p>
    </div>);

}