import React, { useState } from 'react';
import { Comic, Publisher, ComicStatus } from '../types';
import { ComicCard } from './ComicCard';
import { Search, Plus, BookOpen, SlidersHorizontal } from 'lucide-react';

interface ComicsGridProps {
  comics: Comic[];
  publishers: Publisher[];
  selectedComicId?: number | null;
  onSelectComic?: (comic: Comic) => void;
  onEdit: (comic: Comic) => void;
  onDelete: (id: number) => void;
  onStatusChange: (id: number, status: ComicStatus) => void;
  onOpenCoverSearch: (comic: Comic) => void;
  onAddNew: () => void;
}

export const ComicsGrid: React.FC<ComicsGridProps> = ({
  comics,
  publishers,
  selectedComicId,
  onSelectComic,
  onEdit,
  onDelete,
  onStatusChange,
  onOpenCoverSearch,
  onAddNew
}) => {
  const [search, setSearch] = useState('');
  const [selectedPublisher, setSelectedPublisher] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  const filteredComics = comics.filter(c => {
    if (selectedPublisher !== 'all') {
      if (c.publisher_name !== selectedPublisher && c.publisher_id?.toString() !== selectedPublisher) {
        return false;
      }
    }
    if (selectedStatus !== 'all' && c.status !== selectedStatus) {
      return false;
    }
    if (search.trim()) {
      const term = search.toLowerCase();
      const matchTitle = (c.title || '').toLowerCase().includes(term);
      const matchVariant = (c.variant_info || '').toLowerCase().includes(term);
      const matchNotes = (c.notes || '').toLowerCase().includes(term);
      const matchIsbn = (c.isbn || c.ean || '').toLowerCase().includes(term);
      if (!matchTitle && !matchVariant && !matchNotes && !matchIsbn) return false;
    }
    return true;
  });

  // Count per publisher within current month comics
  const pubCounts = new Map<string, number>();
  comics.forEach(c => {
    if (c.publisher_name) {
      pubCounts.set(c.publisher_name, (pubCounts.get(c.publisher_name) || 0) + 1);
    }
  });

  const activePublishers = publishers.filter(p => (pubCounts.get(p.name) || 0) > 0);
  const shownPublishers = activePublishers.length > 0 ? activePublishers : publishers.slice(0, 6);

  return (
    <div className="space-y-5 pb-12">
      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Publisher Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 max-w-full">
          <button
            onClick={() => setSelectedPublisher('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer border ${
              selectedPublisher === 'all'
                ? 'bg-[#F59E0B] border-[#F59E0B] text-[#111216]'
                : 'bg-[#1A1D24] border-[#282B34] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-[#3F4452]'
            }`}
          >
            Tutti ({comics.length})
          </button>

          {shownPublishers.slice(0, 7).map(p => {
            const count = pubCounts.get(p.name) || 0;
            const isActive = selectedPublisher === p.name;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedPublisher(p.name)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 cursor-pointer inline-flex items-center gap-1.5 border ${
                  isActive
                    ? 'bg-[#22262F] border-[#F59E0B] text-[#F3F4F6] font-semibold'
                    : 'bg-[#1A1D24] border-[#282B34] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-[#3F4452]'
                }`}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                <span>{p.name}</span>
                {count > 0 && (
                  <span className="font-mono text-[11px] text-[#6B7280]">({count})</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search & Status Dropdown */}
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
            <input
              type="text"
              placeholder="Cerca titolo, variant, ISBN..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-[#1A1D24] border border-[#282B34] rounded-lg pl-8.5 pr-3 py-1.5 text-xs text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
            />
          </div>

          <div className="relative inline-flex items-center">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
            <select
              value={selectedStatus}
              onChange={e => setSelectedStatus(e.target.value)}
              className="bg-[#1A1D24] border border-[#282B34] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#D1D5DB] focus:outline-hidden focus:border-[#F59E0B] cursor-pointer"
              aria-label="Filtra per stato"
            >
              <option value="all" className="bg-[#16181E]">Tutti gli stati</option>
              <option value="In uscita" className="bg-[#16181E]">In uscita</option>
              <option value="Preordinato" className="bg-[#16181E]">Preordinato</option>
              <option value="Acquistato" className="bg-[#16181E]">Acquistato</option>
              <option value="Da leggere" className="bg-[#16181E]">Da leggere</option>
              <option value="In lettura" className="bg-[#16181E]">In lettura</option>
              <option value="Letto" className="bg-[#16181E]">Letto</option>
              <option value="Venduto" className="bg-[#16181E]">Venduto</option>
            </select>
          </div>
        </div>
      </div>

      {/* Shelf Grid */}
      {filteredComics.length === 0 ? (
        <div className="bg-[#1A1D24] border border-dashed border-[#2F333E] rounded-xl p-12 text-center">
          <BookOpen className="w-9 h-9 text-[#6B7280] mx-auto mb-3" strokeWidth={1.5} />
          <h3 className="text-sm font-bold text-[#F3F4F6] mb-1">Nessun fumetto trovato</h3>
          <p className="text-xs text-[#9CA3AF] mb-4 max-w-sm mx-auto">
            Nessun albo corrisponde ai filtri attivi per questo mese o chiave di ricerca.
          </p>
          <button
            onClick={onAddNew}
            className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#F97316] text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2} />
            <span>Nuovo fumetto</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 2xl:grid-cols-5 gap-x-4 gap-y-5">
          {filteredComics.map(comic => (
            <ComicCard
              key={comic.id}
              comic={comic}
              isSelected={selectedComicId === comic.id}
              onSelect={onSelectComic}
              onEdit={onEdit}
              onDelete={onDelete}
              onStatusChange={onStatusChange}
              onOpenCoverSearch={onOpenCoverSearch}
            />
          ))}
        </div>
      )}
    </div>
  );
};
