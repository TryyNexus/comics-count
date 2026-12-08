import React, { useState, useEffect } from 'react';
import { Comic, ComicStatus } from '../types';
import { getComicCoverUrl, handleCoverError } from '../utils/coverHelper';
import {
  BookOpen,
  Check,
  Edit2,
  Trash2,
  Image as ImageIcon,
  Search
} from 'lucide-react';

interface ComicCardProps {
  comic: Comic;
  isSelected?: boolean;
  onSelect?: (comic: Comic) => void;
  onEdit: (comic: Comic) => void;
  onDelete: (id: number) => void;
  onStatusChange: (id: number, status: ComicStatus) => void;
  onOpenCoverSearch: (comic: Comic) => void;
}

const BADGE_STYLE: Record<ComicStatus, string> = {
  'Letto': 'bg-[#16A34A] text-white border-[#15803D]',
  'Preordinato': 'bg-[#111216]/90 text-[#FBBF24] border-[#F59E0B]/40',
  'Acquistato': 'bg-[#111216]/90 text-[#F3F4F6] border-white/15',
  'Da leggere': 'bg-[#111216]/90 text-[#FB923C] border-[#EA580C]/40',
  'In lettura': 'bg-[#111216]/90 text-[#FBBF24] border-[#F59E0B]/40',
  'In uscita': 'bg-[#111216]/90 text-[#D1D5DB] border-white/15',
  'Venduto': 'bg-[#111216]/90 text-[#9CA3AF] border-white/10'
};

export const ComicCard: React.FC<ComicCardProps> = ({
  comic,
  isSelected = false,
  onSelect,
  onEdit,
  onDelete,
  onStatusChange,
  onOpenCoverSearch
}) => {
  const [imgError, setImgError] = useState(false);
  const coverSrc = getComicCoverUrl(comic);

  useEffect(() => {
    setImgError(false);
  }, [coverSrc]);
  const nextStatus: ComicStatus = comic.status === 'Letto' ? 'Da leggere' : 'Letto';
  const badgeClass = BADGE_STYLE[comic.status] || BADGE_STYLE['Acquistato'];

  return (
    <article
      onClick={() => onSelect?.(comic)}
      className="flex flex-col gap-2 group cursor-pointer"
    >
      {/* 2:3 Cover Book Container on Dark Graphite Canvas */}
      <div
        className={`relative aspect-2/3 w-full rounded-lg overflow-hidden bg-[#1A1D24] border transition-all duration-200 ${
          isSelected
            ? 'border-[#F59E0B] ring-2 ring-[#F59E0B] ring-offset-2 ring-offset-[#111216]'
            : 'border-[#282B34] group-hover:border-[#3F4452]'
        }`}
        style={{ boxShadow: isSelected ? '0 8px 24px rgba(0,0,0,0.6)' : '0 4px 12px rgba(0,0,0,0.35)' }}
      >
        {coverSrc && !imgError ? (
          <img
            src={coverSrc}
            alt={comic.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300 ease-out"
            loading="lazy"
            onError={(e) => {
              handleCoverError(e, comic, () => setImgError(true));
            }}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#6B7280] p-4 text-center bg-[#16181E]">
            <BookOpen className="w-8 h-8 mb-2 text-[#4B5563]" strokeWidth={1.5} />
            <span className="text-[11px] font-medium text-[#9CA3AF]">Nessuna copertina</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenCoverSearch(comic);
              }}
              className="mt-2.5 text-[11px] font-semibold text-[#F59E0B] hover:text-[#FBBF24] inline-flex items-center gap-1 bg-[#22262F] px-2.5 py-1 rounded-md border border-[#323642] cursor-pointer"
            >
              <Search className="w-3 h-3" strokeWidth={1.75} />
              <span>Cerca HVC</span>
            </button>
          </div>
        )}

        {/* Top-left Status Badge */}
        <div className="absolute top-2 left-2 z-10">
          <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border ${badgeClass}`}>
            {comic.status}
          </span>
        </div>

        {/* Top-right Issue Number */}
        {comic.issue_number && (
          <div className="absolute top-2 right-2 z-10">
            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#111216]/90 text-[#F3F4F6] border border-white/15">
              #{comic.issue_number}
            </span>
          </div>
        )}

        {/* Quick Hover Action Dock */}
        <div
          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D0E12]/95 via-[#0D0E12]/80 to-transparent pt-7 pb-2 px-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center gap-1.5 z-10"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onStatusChange(comic.id, nextStatus)}
            title={comic.status === 'Letto' ? 'Segna come da leggere' : 'Segna come letto'}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer border ${
              comic.status === 'Letto'
                ? 'bg-[#22262F] border-[#323642] text-[#D1D5DB] hover:text-white'
                : 'bg-[#16A34A] border-[#15803D] text-white hover:bg-[#15803D]'
            }`}
          >
            <Check className="w-3 h-3" strokeWidth={2} />
            <span>{comic.status === 'Letto' ? 'Letto' : 'Letto'}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenCoverSearch(comic)}
            title="Cerca o cambia copertina"
            className="p-1.5 rounded-md bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#F3F4F6] cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => onEdit(comic)}
            title="Modifica scheda"
            className="p-1.5 rounded-md bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#F3F4F6] cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => onDelete(comic.id)}
            title="Elimina"
            className="p-1.5 rounded-md bg-[#22262F] hover:bg-[#EF4444] border border-[#323642] hover:border-[#EF4444] text-[#D1D5DB] hover:text-white cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Editorial Caption Under Cover */}
      <div className="px-0.5 space-y-0.5 min-w-0">
        <h3
          className={`text-[13px] font-semibold leading-snug truncate transition-colors ${
            isSelected ? 'text-[#FBBF24]' : 'text-[#F3F4F6] group-hover:text-white'
          }`}
          title={comic.title}
        >
          {comic.title}
        </h3>
        <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF]">
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: comic.publisher_color || '#F59E0B' }}
            />
            <span className="truncate">{comic.publisher_name || 'Altro'}</span>
          </span>
          <span className="font-mono font-medium text-[#F3F4F6] shrink-0">
            € {comic.purchase_price.toFixed(2).replace('.', ',')}
          </span>
        </div>
      </div>
    </article>
  );
};
