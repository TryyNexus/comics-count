import React, { useState, useEffect } from 'react';
import { Comic, ComicStatus } from '../types';
import { getComicCoverUrl, handleCoverError } from '../utils/coverHelper';
import {
  X,
  BookOpen,
  Edit2,
  Tag,
  Trash2,
  Search,
  Check,
  Barcode
} from 'lucide-react';

interface ComicInspectorDrawerProps {
  comic: Comic | null;
  isDesktopOpen: boolean;
  isOverlayOpen: boolean;
  onClose: () => void;
  onEdit: (comic: Comic) => void;
  onDelete: (id: number) => void;
  onStatusChange: (id: number, status: ComicStatus) => void;
  onOpenCoverSearch: (comic: Comic) => void;
  onSellComic: (comic: Comic) => void;
}

const STATUS_STYLES: Record<ComicStatus, string> = {
  'Letto': 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/35',
  'Preordinato': 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/35',
  'Acquistato': 'bg-[#22262F] text-[#F3F4F6] border-[#323642]',
  'In lettura': 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/35',
  'Da leggere': 'bg-[#EA580C]/15 text-[#FB923C] border-[#EA580C]/35',
  'In uscita': 'bg-[#22262F] text-[#9CA3AF] border-[#323642]',
  'Venduto': 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/35'
};

export const ComicInspectorDrawer: React.FC<ComicInspectorDrawerProps> = ({
  comic,
  isDesktopOpen,
  isOverlayOpen,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
  onOpenCoverSearch,
  onSellComic
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [comic?.id, comic?.cover_url, comic?.local_cover_path]);

  if (!comic && !isDesktopOpen && !isOverlayOpen) return null;

  const coverSrc = comic ? getComicCoverUrl(comic) : null;
  const savings = comic && comic.cover_price > comic.purchase_price
    ? comic.cover_price - comic.purchase_price
    : 0;
  const discountPct = comic && comic.cover_price > 0 && savings > 0
    ? Math.round((savings / comic.cover_price) * 100)
    : 0;

  const renderContent = () => {
    if (!comic) {
      return (
        <div className="flex-1 flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#9CA3AF]">Scheda Albo</span>
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-lg bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer"
              aria-label="Chiudi scheda"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
          <div className="flex flex-col items-center justify-center text-center py-16 px-4">
            <div className="w-11 h-11 rounded-xl bg-[#1A1D24] border border-[#282B34] flex items-center justify-center text-[#6B7280] mb-3">
              <BookOpen className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <p className="text-sm font-semibold text-[#F3F4F6] mb-1">Nessun albo selezionato</p>
            <p className="text-xs text-[#9CA3AF]">
              Seleziona una copertina o una riga per ispezionare prezzi, stato e note.
            </p>
          </div>
          <div />
        </div>
      );
    }

    const statusBadgeClass = STATUS_STYLES[comic.status] || STATUS_STYLES['Acquistato'];

    return (
      <div className="flex-1 flex flex-col justify-between p-5 overflow-y-auto">
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#9CA3AF] font-mono tabular-nums">
              Scheda Albo #{comic.id}
            </span>
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-lg bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer"
              title="Chiudi scheda"
              aria-label="Chiudi scheda"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {/* Hero cover + title */}
          <div className="flex gap-3.5 items-start">
            <div
              onClick={() => onOpenCoverSearch(comic)}
              className="w-[92px] h-[138px] rounded-lg overflow-hidden bg-[#111216] border border-[#2F333E] shrink-0 cursor-pointer group relative"
              style={{ boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)' }}
              title="Clicca per cercare o cambiare copertina"
            >
              {coverSrc && !imgError ? (
                <img
                  src={coverSrc}
                  alt={comic.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => handleCoverError(e, comic, () => setImgError(true))}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#6B7280] p-2 text-center">
                  <BookOpen className="w-5 h-5 mb-1" strokeWidth={1.75} />
                  <span className="text-[10px]">Cerca HVC</span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="text-[15px] font-bold text-[#F3F4F6] leading-snug break-words">
                {comic.title}
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: comic.publisher_color || '#F59E0B' }}
                />
                <span className="truncate">
                  {comic.publisher_name || 'Altro'} · {comic.month} {comic.year}
                </span>
              </div>

              <div className="pt-0.5">
                <select
                  value={comic.status}
                  onChange={(e) => onStatusChange(comic.id, e.target.value as ComicStatus)}
                  className={`text-xs font-semibold px-2.5 py-1 rounded-md border cursor-pointer focus:outline-hidden ${statusBadgeClass}`}
                  aria-label="Stato albo"
                >
                  <option value="In uscita" className="bg-[#16181E] text-[#F3F4F6]">In uscita</option>
                  <option value="Preordinato" className="bg-[#16181E] text-[#F3F4F6]">Preordinato</option>
                  <option value="Acquistato" className="bg-[#16181E] text-[#F3F4F6]">Acquistato</option>
                  <option value="Da leggere" className="bg-[#16181E] text-[#F3F4F6]">Da leggere</option>
                  <option value="In lettura" className="bg-[#16181E] text-[#F3F4F6]">In lettura</option>
                  <option value="Letto" className="bg-[#16181E] text-[#F3F4F6]">Letto</option>
                  <option value="Venduto" className="bg-[#16181E] text-[#F3F4F6]">Venduto</option>
                </select>
              </div>
            </div>
          </div>

          {/* Financial & Metadata Ledger */}
          <div className="border-t border-[#252831] pt-4 space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-[#9CA3AF]">Prezzo pagato</span>
              <span className="font-mono font-semibold text-[#F3F4F6]">
                € {comic.purchase_price.toFixed(2).replace('.', ',')}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#9CA3AF]">Prezzo di copertina</span>
              <span className="font-mono font-medium text-[#D1D5DB]">
                € {comic.cover_price.toFixed(2).replace('.', ',')}
              </span>
            </div>
            {savings > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">Risparmio</span>
                <span className="font-mono font-semibold text-[#4ADE80]">
                  -€ {savings.toFixed(2).replace('.', ',')} (-{discountPct}%)
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-[#9CA3AF]">Canale d'acquisto</span>
              <span className="font-medium text-[#F3F4F6]">{comic.channel || 'Fumetteria'}</span>
            </div>
            {comic.issue_number && (
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">Numero / Volume</span>
                <span className="font-mono font-semibold text-[#F59E0B]">#{comic.issue_number}</span>
              </div>
            )}
            {comic.variant_info && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9CA3AF] shrink-0">Variante</span>
                <span className="text-xs font-medium text-[#F3F4F6] text-right truncate" title={comic.variant_info}>
                  {comic.variant_info}
                </span>
              </div>
            )}
            {(comic.isbn || comic.ean) && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9CA3AF] flex items-center gap-1 shrink-0">
                  <Barcode className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Codice
                </span>
                <span className="font-mono text-xs text-[#D1D5DB] truncate">{comic.isbn || comic.ean}</span>
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="border-t border-[#252831] pt-4 space-y-2">
            <span className="text-xs font-semibold text-[#9CA3AF] block">Note personali</span>
            <div className="bg-[#111216] border border-[#252831] rounded-lg p-3 text-xs leading-relaxed text-[#D1D5DB]">
              {comic.notes ? comic.notes : (
                <span className="text-[#6B7280]">Nessuna nota registrata per questo albo.</span>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-5 mt-5 border-t border-[#252831] space-y-2">
          <button
            onClick={() => onEdit(comic)}
            className="w-full py-2 px-3 rounded-lg bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#F3F4F6] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Modifica dettagli</span>
          </button>

          {comic.status !== 'Venduto' && (
            <button
              onClick={() => onSellComic(comic)}
              className="w-full py-2 px-3 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Registra vendita</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => onStatusChange(comic.id, comic.status === 'Letto' ? 'Da leggere' : 'Letto')}
              className="py-1.5 px-2.5 rounded-lg bg-[#1A1D24] hover:bg-[#22262F] border border-[#282B34] text-[#D1D5DB] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-[#4ADE80]" strokeWidth={1.75} />
              <span>{comic.status === 'Letto' ? 'Da leggere' : 'Segna letto'}</span>
            </button>

            <button
              onClick={() => onOpenCoverSearch(comic)}
              className="py-1.5 px-2.5 rounded-lg bg-[#1A1D24] hover:bg-[#22262F] border border-[#282B34] text-[#D1D5DB] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.75} />
              <span>Cerca HVC</span>
            </button>
          </div>

          <button
            onClick={() => onDelete(comic.id)}
            className="w-full py-1.5 px-2 rounded-lg text-[#9CA3AF] hover:text-[#EF4444] hover:bg-[#EF4444]/10 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Elimina dalla collezione</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Inline Right Rail (xl+) */}
      {isDesktopOpen && (
        <aside className="hidden xl:flex w-[336px] shrink-0 bg-[#16181E] border-l border-[#252831] h-screen sticky top-0 flex-col">
          {renderContent()}
        </aside>
      )}

      {/* Slide-over Drawer for < xl screens when explicitly opened */}
      {isOverlayOpen && (
        <div
          className="xl:hidden fixed inset-0 z-50 flex justify-end bg-black/75"
          onClick={onClose}
        >
          <aside
            className="w-full max-w-[360px] h-full bg-[#16181E] border-l border-[#2F333E] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderContent()}
          </aside>
        </div>
      )}
    </>
  );
};
