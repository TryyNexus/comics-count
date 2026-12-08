import React, { useState } from 'react';
import { Comic, ComicStatus, Publisher } from '../types';
import { getComicCoverUrl, handleCoverError } from '../utils/coverHelper';
import {
  Edit2,
  Trash2,
  Check,
  Plus,
  Search,
  Barcode,
  BookOpen,
  Image as ImageIcon,
  Columns3,
  Smartphone,
  CheckCircle2,
  Clock
} from 'lucide-react';

interface AccountingTableProps {
  comics: Comic[];
  publishers: Publisher[];
  selectedComicId?: number | null;
  onSelectComic?: (comic: Comic) => void;
  onEdit: (comic: Comic) => void;
  onDelete: (id: number) => void;
  onStatusChange: (id: number, status: ComicStatus) => void;
  onOpenCoverSearch: (comic: Comic) => void;
  onQuickAdd: (defaultPublisherName: string) => void;
  monthlySpent: number;
  year: string;
  month: string;
}

export type CategoryColumn = 'dc' | 'marvel' | 'manga' | 'altro' | 'ordini' | 'eventi';

export function getComicColumn(c: Comic): CategoryColumn {
  const pName = (c.publisher_name || '').toLowerCase();
  const chan = (c.channel || '').toLowerCase();
  const title = (c.title || '').toLowerCase();

  if (title.startsWith('hvc ordine') || chan.includes('online') || chan.includes('usato') || pName.includes('ordini')) {
    if (chan.includes('hvc') && !title.startsWith('hvc ordine')) {
      // route to DC, Marvel or Altro below
    } else {
      return 'ordini';
    }
  }

  if (pName.includes('dc')) return 'dc';
  if (pName.includes('marvel')) return 'marvel';
  if (pName.includes('manga') || pName.includes('star') || pName.includes('j-pop')) return 'manga';
  if (pName.includes('eventi') || chan.includes('fiera')) return 'eventi';
  return 'altro';
}

export const AccountingTable: React.FC<AccountingTableProps> = ({
  comics,
  publishers: _publishers,
  selectedComicId,
  onSelectComic,
  onEdit,
  onDelete,
  onStatusChange,
  onOpenCoverSearch,
  onQuickAdd,
  monthlySpent,
  year,
  month
}) => {
  const [tableSearch, setTableSearch] = useState('');
  const [previewCover, setPreviewCover] = useState<{ title: string; src: string } | null>(null);
  const [mobileCategory, setMobileCategory] = useState<'all' | CategoryColumn>('all');
  const [mobileViewMode, setMobileViewMode] = useState<'cards' | 'table'>('cards');

  const filteredComics = comics.filter(c => {
    if (!tableSearch.trim()) return true;
    const term = tableSearch.toLowerCase();
    return (
      (c.title || '').toLowerCase().includes(term) ||
      (c.variant_info || '').toLowerCase().includes(term) ||
      (c.isbn || c.ean || '').toLowerCase().includes(term) ||
      (c.notes || '').toLowerCase().includes(term)
    );
  });

  const dcList = filteredComics.filter(c => getComicColumn(c) === 'dc');
  const marvelList = filteredComics.filter(c => getComicColumn(c) === 'marvel');
  const mangaList = filteredComics.filter(c => getComicColumn(c) === 'manga');
  const altroList = filteredComics.filter(c => getComicColumn(c) === 'altro');
  const ordiniList = filteredComics.filter(c => getComicColumn(c) === 'ordini');
  const eventiList = filteredComics.filter(c => getComicColumn(c) === 'eventi');

  const maxRows = Math.max(
    dcList.length,
    marvelList.length,
    mangaList.length,
    altroList.length,
    ordiniList.length,
    eventiList.length,
    3
  );
  const rows = Array.from({ length: maxRows });

  const sumDC = dcList.reduce((acc, c) => acc + c.purchase_price, 0);
  const sumMarvel = marvelList.reduce((acc, c) => acc + c.purchase_price, 0);
  const sumManga = mangaList.reduce((acc, c) => acc + c.purchase_price, 0);
  const sumAltro = altroList.reduce((acc, c) => acc + c.purchase_price, 0);
  const sumOrdini = ordiniList.reduce((acc, c) => acc + c.purchase_price, 0);
  const sumEventi = eventiList.reduce((acc, c) => acc + c.purchase_price, 0);

  const mobileComicsList = mobileCategory === 'all'
    ? filteredComics
    : filteredComics.filter(c => getComicColumn(c) === mobileCategory);

  const getCategoryMeta = (cat: CategoryColumn) => {
    switch (cat) {
      case 'dc': return { name: 'DC Comics', dot: '#38BDF8', badge: 'bg-[#0284C7]/15 text-[#38BDF8] border-[#0284C7]/35' };
      case 'marvel': return { name: 'Marvel', dot: '#FB7185', badge: 'bg-[#E11D48]/15 text-[#FB7185] border-[#E11D48]/35' };
      case 'manga': return { name: 'Manga', dot: '#C084FC', badge: 'bg-[#7C3AED]/15 text-[#C084FC] border-[#7C3AED]/35' };
      case 'altro': return { name: 'Altro / Indie', dot: '#4ADE80', badge: 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/35' };
      case 'ordini': return { name: 'Ordini / HVC', dot: '#9CA3AF', badge: 'bg-[#22262F] text-[#D1D5DB] border-[#323642]' };
      case 'eventi': return { name: 'Eventi / Fiere', dot: '#F59E0B', badge: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/35' };
    }
  };

  const renderCellContent = (comic: Comic | undefined, isLast: boolean, colIdx: number) => {
    if (!comic) {
      return (
        <td key={`empty-${colIdx}`} className={`p-2.5 text-[#3F4452] text-center ${isLast ? '' : 'border-r border-[#252831]'}`}>
          —
        </td>
      );
    }

    const coverSrc = getComicCoverUrl(comic);
    const isRead = comic.status === 'Letto';
    const isSelected = selectedComicId === comic.id;

    return (
      <td
        key={comic.id}
        onClick={() => onSelectComic?.(comic)}
        className={`p-2 sm:p-2.5 align-top transition-colors group cursor-pointer ${
          isLast ? '' : 'border-r border-[#252831]'
        } ${isSelected ? 'bg-[#F59E0B]/8' : 'hover:bg-[#22262F]/60'}`}
      >
        <div className="flex gap-2.5">
          {/* Miniature Cover Thumbnail */}
          <div
            className="w-8.5 h-12 shrink-0 bg-[#111216] rounded-md border border-[#2F333E] overflow-hidden relative cursor-pointer group/thumb"
            onClick={(e) => {
              e.stopPropagation();
              if (coverSrc) setPreviewCover({ title: comic.title, src: coverSrc });
              else onOpenCoverSearch(comic);
            }}
            title={coverSrc ? 'Clicca per ingrandire copertina' : 'Cerca copertina'}
          >
            {coverSrc ? (
              <>
                <img
                  src={coverSrc}
                  alt={comic.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover/thumb:scale-108 transition-transform duration-200"
                  onError={(e) => {
                    handleCoverError(e, comic, () => {
                      const img = e.currentTarget;
                      img.style.display = 'none';
                      const fallback = img.nextElementSibling as HTMLElement;
                      if (fallback) fallback.style.display = 'flex';
                    });
                  }}
                />
                <div className="w-full h-full hidden flex-col items-center justify-center text-[#6B7280] bg-[#111216]">
                  <BookOpen className="w-3 h-3" strokeWidth={1.5} />
                </div>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[#6B7280] bg-[#111216]">
                <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
              </div>
            )}
          </div>

          {/* Details */}
          <div className="grow min-w-0 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1 flex-wrap mb-0.5">
                {comic.issue_number && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-[#111216] text-[#F3F4F6] font-mono border border-[#282B34]">
                    #{comic.issue_number}
                  </span>
                )}
                {comic.variant_info && (
                  <span
                    className="text-[9px] font-medium px-1.5 py-0.2 rounded bg-[#F59E0B]/10 text-[#FBBF24] border border-[#F59E0B]/25 truncate max-w-[115px]"
                    title={comic.variant_info}
                  >
                    {comic.variant_info}
                  </span>
                )}
              </div>

              <div
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(comic);
                }}
                className="font-semibold text-[#F3F4F6] text-xs leading-snug truncate hover:text-[#FBBF24] cursor-pointer"
                title={comic.title}
              >
                {comic.title}
              </div>

              {(comic.isbn || comic.ean) && (
                <div className="text-[10px] text-[#9CA3AF] font-mono flex items-center gap-1 mt-0.5">
                  <Barcode className="w-3 h-3 text-[#6B7280] shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{comic.isbn || comic.ean}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-[#252831]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStatusChange(comic.id, isRead ? 'Da leggere' : 'Letto');
                }}
                className={`cursor-pointer px-1.5 py-0.5 rounded text-[9px] font-semibold flex items-center gap-1 border ${
                  isRead
                    ? 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/30 hover:bg-[#16A34A]/25'
                    : comic.status === 'Preordinato'
                    ? 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30 hover:bg-[#F59E0B]/25'
                    : 'bg-[#22262F] text-[#D1D5DB] border-[#323642] hover:text-white'
                }`}
                title="Clicca per cambiare stato lettura"
              >
                {isRead && <Check className="w-2.5 h-2.5" strokeWidth={2} />}
                <span>{comic.status}</span>
              </button>

              <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                <span className="font-mono font-semibold text-[#F3F4F6] text-xs whitespace-nowrap group-hover:hidden">
                  € {comic.purchase_price > 0 ? comic.purchase_price.toFixed(2).replace('.', ',') : '0,00'}
                </span>
                <div className="hidden group-hover:flex items-center gap-0.5">
                  <button
                    onClick={() => onOpenCoverSearch(comic)}
                    className="text-[#9CA3AF] hover:text-[#F59E0B] p-0.5 cursor-pointer"
                    title="Cerca copertina"
                  >
                    <ImageIcon className="w-3 h-3" strokeWidth={1.75} />
                  </button>
                  <button
                    onClick={() => onEdit(comic)}
                    className="text-[#9CA3AF] hover:text-white p-0.5 cursor-pointer"
                    title="Modifica"
                  >
                    <Edit2 className="w-3 h-3" strokeWidth={1.75} />
                  </button>
                  <button
                    onClick={() => onDelete(comic.id)}
                    className="text-[#9CA3AF] hover:text-[#EF4444] p-0.5 cursor-pointer"
                    title="Elimina"
                  >
                    <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </td>
    );
  };

  return (
    <div className="space-y-4 pb-12">
      {/* Toolbar */}
      <div className="bg-[#1A1D24] border border-[#282B34] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#F3F4F6] flex items-center gap-2">
            <span>Prospetto 6 Colonne — {month} {year}</span>
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            Suddivisione automatica per editore, ordini e fiere · clicca un albo per aprire la scheda laterale.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
            <input
              type="text"
              placeholder="Filtra in tabella..."
              value={tableSearch}
              onChange={e => setTableSearch(e.target.value)}
              className="w-full bg-[#13151A] border border-[#2F333E] rounded-lg pl-8.5 pr-3 py-1.5 text-xs text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
            />
          </div>

          <div className="bg-[#13151A] border border-[#282B34] px-3 py-1.5 rounded-lg flex items-center gap-2">
            <span className="text-xs text-[#9CA3AF]">Totale mese:</span>
            <span className="text-sm font-bold text-[#F59E0B] font-mono">
              € {monthlySpent.toFixed(2).replace('.', ',')}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile View Controls */}
      <div className="md:hidden space-y-2.5">
        <div className="flex items-center justify-between bg-[#1A1D24] p-2 rounded-xl border border-[#282B34] text-xs">
          <span className="text-[#9CA3AF] font-medium pl-1">Vista:</span>
          <div className="flex gap-1">
            <button
              onClick={() => setMobileViewMode('cards')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer ${
                mobileViewMode === 'cards' ? 'bg-[#EA580C] text-white' : 'text-[#9CA3AF]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Schede</span>
            </button>
            <button
              onClick={() => setMobileViewMode('table')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer ${
                mobileViewMode === 'table' ? 'bg-[#EA580C] text-white' : 'text-[#9CA3AF]'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Tabella</span>
            </button>
          </div>
        </div>

        {mobileViewMode === 'cards' && (
          <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs">
            <button
              onClick={() => setMobileCategory('all')}
              className={`px-3 py-1.5 rounded-full font-semibold shrink-0 cursor-pointer border ${
                mobileCategory === 'all'
                  ? 'bg-[#F59E0B] border-[#F59E0B] text-[#111216]'
                  : 'bg-[#1A1D24] border-[#282B34] text-[#9CA3AF]'
              }`}
            >
              Tutti ({filteredComics.length})
            </button>
            {(['dc', 'marvel', 'manga', 'altro', 'ordini', 'eventi'] as CategoryColumn[]).map(cat => {
              const meta = getCategoryMeta(cat);
              const count = cat === 'dc' ? dcList.length : cat === 'marvel' ? marvelList.length : cat === 'manga' ? mangaList.length : cat === 'altro' ? altroList.length : cat === 'ordini' ? ordiniList.length : eventiList.length;
              return (
                <button
                  key={cat}
                  onClick={() => setMobileCategory(cat)}
                  className={`px-3 py-1.5 rounded-full font-medium shrink-0 cursor-pointer border inline-flex items-center gap-1.5 ${
                    mobileCategory === cat
                      ? 'bg-[#22262F] border-[#F59E0B] text-white font-semibold'
                      : 'bg-[#1A1D24] border-[#282B34] text-[#9CA3AF]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.dot }} />
                  <span>{meta.name} ({count})</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Mobile Cards List */}
      <div className={`space-y-2.5 ${mobileViewMode === 'cards' ? 'block md:hidden' : 'hidden'}`}>
        {mobileComicsList.length === 0 ? (
          <div className="p-8 text-center bg-[#1A1D24] border border-[#282B34] rounded-xl text-[#9CA3AF] text-sm">
            Nessun fumetto in questa categoria per {month} {year}.
          </div>
        ) : (
          mobileComicsList.map(comic => {
            const coverSrc = getComicCoverUrl(comic);
            const isRead = comic.status === 'Letto';
            const col = getComicColumn(comic);
            const meta = getCategoryMeta(col);

            return (
              <div
                key={comic.id}
                onClick={() => onSelectComic?.(comic)}
                className="bg-[#1A1D24] border border-[#282B34] rounded-xl p-3 flex gap-3 items-center cursor-pointer"
              >
                <div
                  className="w-12 h-16 shrink-0 bg-[#111216] rounded-md border border-[#2F333E] overflow-hidden cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (coverSrc) setPreviewCover({ title: comic.title, src: coverSrc });
                    else onOpenCoverSearch(comic);
                  }}
                >
                  {coverSrc ? (
                    <img src={coverSrc} alt={comic.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#6B7280]">
                      <BookOpen className="w-4 h-4" strokeWidth={1.5} />
                    </div>
                  )}
                </div>

                <div className="grow min-w-0">
                  <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${meta.badge}`}>
                      {meta.name}
                    </span>
                    {comic.issue_number && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#111216] text-[#D1D5DB] font-mono">
                        #{comic.issue_number}
                      </span>
                    )}
                  </div>

                  <h4 className="font-semibold text-[#F3F4F6] text-xs truncate">{comic.title}</h4>

                  <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-[#252831]">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onStatusChange(comic.id, isRead ? 'Da leggere' : 'Letto');
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-1 border cursor-pointer ${
                        isRead
                          ? 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/30'
                          : 'bg-[#22262F] text-[#D1D5DB] border-[#323642]'
                      }`}
                    >
                      {isRead ? <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} /> : <Clock className="w-3 h-3" strokeWidth={1.75} />}
                      <span>{comic.status}</span>
                    </button>

                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <span className="font-mono font-semibold text-[#F3F4F6] text-xs">
                        € {comic.purchase_price > 0 ? comic.purchase_price.toFixed(2).replace('.', ',') : '0,00'}
                      </span>
                      <button onClick={() => onEdit(comic)} className="text-[#9CA3AF] hover:text-white p-1" title="Modifica">
                        <Edit2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop 6-Column Spreadsheet */}
      <div className={`bg-[#1A1D24] border border-[#282B34] rounded-xl overflow-hidden ${mobileViewMode === 'table' ? 'block' : 'hidden md:block'}`}>
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-left text-xs border-collapse min-w-[1020px]">
            <thead>
              <tr className="border-b border-[#2F333E] bg-[#16181E] font-semibold text-xs">
                <th className="p-3 border-r border-[#252831] text-[#38BDF8]" style={{ width: '16.6%' }}>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#38BDF8]" />
                      DC Comics ({dcList.length})
                    </span>
                    <button onClick={() => onQuickAdd('DC')} className="p-1 rounded hover:bg-[#22262F] cursor-pointer" title="Aggiungi DC">
                      <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                    </button>
                  </div>
                </th>

                <th className="p-3 border-r border-[#252831] text-[#FB7185]" style={{ width: '16.6%' }}>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#FB7185]" />
                      Marvel ({marvelList.length})
                    </span>
                    <button onClick={() => onQuickAdd('Marvel')} className="p-1 rounded hover:bg-[#22262F] cursor-pointer" title="Aggiungi Marvel">
                      <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                    </button>
                  </div>
                </th>

                <th className="p-3 border-r border-[#252831] text-[#C084FC]" style={{ width: '16.6%' }}>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#C084FC]" />
                      Manga ({mangaList.length})
                    </span>
                    <button onClick={() => onQuickAdd('Manga')} className="p-1 rounded hover:bg-[#22262F] cursor-pointer" title="Aggiungi Manga">
                      <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                    </button>
                  </div>
                </th>

                <th className="p-3 border-r border-[#252831] text-[#4ADE80]" style={{ width: '16.6%' }}>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#4ADE80]" />
                      Altro / Indie ({altroList.length})
                    </span>
                    <button onClick={() => onQuickAdd('Altro')} className="p-1 rounded hover:bg-[#22262F] cursor-pointer" title="Aggiungi Altro">
                      <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                    </button>
                  </div>
                </th>

                <th className="p-3 border-r border-[#252831] text-[#D1D5DB]" style={{ width: '16.6%' }}>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#9CA3AF]" />
                      Ordini &amp; Vinted ({ordiniList.length})
                    </span>
                    <button onClick={() => onQuickAdd('Ordini / Usato')} className="p-1 rounded hover:bg-[#22262F] cursor-pointer" title="Aggiungi Ordine">
                      <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                    </button>
                  </div>
                </th>

                <th className="p-3 text-[#FBBF24]" style={{ width: '16.6%' }}>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
                      Eventi / Fiere ({eventiList.length})
                    </span>
                    <button onClick={() => onQuickAdd('Eventi / Fiere')} className="p-1 rounded hover:bg-[#22262F] cursor-pointer" title="Aggiungi Evento">
                      <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                    </button>
                  </div>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#252831] font-normal">
              {rows.map((_, idx) => (
                <tr key={idx}>
                  {renderCellContent(dcList[idx], false, 0)}
                  {renderCellContent(marvelList[idx], false, 1)}
                  {renderCellContent(mangaList[idx], false, 2)}
                  {renderCellContent(altroList[idx], false, 3)}
                  {renderCellContent(ordiniList[idx], false, 4)}
                  {renderCellContent(eventiList[idx], true, 5)}
                </tr>
              ))}
            </tbody>

            <tfoot>
              <tr className="bg-[#16181E] font-semibold border-t border-[#2F333E] text-xs">
                <td className="p-3 border-r border-[#252831]">
                  <div className="flex justify-between items-center text-[#38BDF8]">
                    <span>DC</span>
                    <span className="font-mono text-sm">€ {sumDC.toFixed(2).replace('.', ',')}</span>
                  </div>
                </td>
                <td className="p-3 border-r border-[#252831]">
                  <div className="flex justify-between items-center text-[#FB7185]">
                    <span>Marvel</span>
                    <span className="font-mono text-sm">€ {sumMarvel.toFixed(2).replace('.', ',')}</span>
                  </div>
                </td>
                <td className="p-3 border-r border-[#252831]">
                  <div className="flex justify-between items-center text-[#C084FC]">
                    <span>Manga</span>
                    <span className="font-mono text-sm">€ {sumManga.toFixed(2).replace('.', ',')}</span>
                  </div>
                </td>
                <td className="p-3 border-r border-[#252831]">
                  <div className="flex justify-between items-center text-[#4ADE80]">
                    <span>Altro</span>
                    <span className="font-mono text-sm">€ {sumAltro.toFixed(2).replace('.', ',')}</span>
                  </div>
                </td>
                <td className="p-3 border-r border-[#252831]">
                  <div className="flex justify-between items-center text-[#D1D5DB]">
                    <span>Ordini</span>
                    <span className="font-mono text-sm">€ {sumOrdini.toFixed(2).replace('.', ',')}</span>
                  </div>
                </td>
                <td className="p-3">
                  <div className="flex justify-between items-center text-[#FBBF24]">
                    <span>Eventi</span>
                    <span className="font-mono text-sm">€ {sumEventi.toFixed(2).replace('.', ',')}</span>
                  </div>
                </td>
              </tr>

              <tr className="bg-[#13151A] border-t border-[#252831] text-xs text-[#F3F4F6]">
                <td colSpan={6} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="text-xs text-[#9CA3AF] font-mono">
                      Somma colonne: {sumDC.toFixed(2)} + {sumMarvel.toFixed(2)} + {sumManga.toFixed(2)} + {sumAltro.toFixed(2)} + {sumOrdini.toFixed(2)} + {sumEventi.toFixed(2)}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs text-[#9CA3AF] font-semibold">Totale {month} {year}:</span>
                      <span className="text-base font-bold text-[#F59E0B] font-mono bg-[#1A1D24] px-3 py-1 rounded-lg border border-[#2F333E]">
                        € {monthlySpent.toFixed(2).replace('.', ',')}
                      </span>
                    </div>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Enlarged Cover Preview Modal */}
      {previewCover && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPreviewCover(null)}
        >
          <div className="bg-[#16181E] p-3.5 rounded-2xl max-w-sm w-full border border-[#2F333E] shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="aspect-2/3 w-full rounded-lg overflow-hidden mb-3 bg-[#111216]">
              <img src={previewCover.src} alt={previewCover.title} referrerPolicy="no-referrer" className="w-full h-full object-contain" />
            </div>
            <h4 className="text-xs font-semibold text-[#F3F4F6] truncate text-center mb-2.5">{previewCover.title}</h4>
            <button
              onClick={() => setPreviewCover(null)}
              className="w-full py-2 rounded-lg bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-xs font-semibold text-[#F3F4F6] cursor-pointer"
            >
              Chiudi anteprima
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
