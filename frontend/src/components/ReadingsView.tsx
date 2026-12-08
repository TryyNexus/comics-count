import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Reading, PurchasedComic, ComicStatus } from '../types';
import { api } from '../api';
import { getComicCoverUrl } from '../utils/coverHelper';
import {
  BookOpen,
  Plus,
  Trash2,
  Star,
  CheckCircle,
  Search,
  Filter,
  X,
  Check,
  RefreshCw
} from 'lucide-react';

interface ReadingsViewProps {
  currentYear: string;
  currentMonth: string;
  onStatusChange?: (id: number, status: ComicStatus) => void;
  onComicsRefresh?: () => void;
}

const MONTHS = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
];

type CategoryFilter = 'Tutti' | 'Marvel' | 'DC' | 'Manga' | 'Altro';

export const ReadingsView: React.FC<ReadingsViewProps> = ({
  currentYear,
  currentMonth,
  onStatusChange,
  onComicsRefresh
}) => {
  const [readings, setReadings] = useState<Reading[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [isAdding, setIsAdding] = useState(false);

  const [purchasedComics, setPurchasedComics] = useState<PurchasedComic[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('Tutti');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedComic, setSelectedComic] = useState<PurchasedComic | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [previewCover, setPreviewCover] = useState<{ title: string; src: string } | null>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadReadings();
  }, [currentYear, selectedMonth]);

  useEffect(() => {
    loadPurchasedComics();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadReadings = async () => {
    try {
      const items = await api.getReadings(currentYear, selectedMonth);
      setReadings(items);
    } catch (e) {
      console.error('Errore nel caricamento delle letture:', e);
    }
  };

  const loadPurchasedComics = async () => {
    try {
      const items = await api.getPurchasedComics();
      setPurchasedComics(items);
    } catch (e) {
      console.error('Errore nel caricamento dei fumetti acquistati:', e);
    }
  };

  const filteredComics = useMemo(() => {
    let list = purchasedComics;
    if (selectedCategory !== 'Tutti') {
      list = list.filter(c => c.category === selectedCategory);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const tokens = q.split(/\s+/);
      list = list.filter(c => {
        const fullString = `${c.title} ${c.series || ''} ${c.issue_number ? '#' + c.issue_number : ''} ${c.variant_info || ''}`.toLowerCase();
        return tokens.every(token => fullString.includes(token));
      });
    }
    return list;
  }, [purchasedComics, selectedCategory, searchQuery]);

  const handleSelectComic = (comic: PurchasedComic) => {
    setSelectedComic(comic);
    setSearchQuery(comic.title);
    setSelectedCategory(comic.category);
    setIsDropdownOpen(false);
  };

  const handleClearSelectedComic = () => {
    setSelectedComic(null);
    setSearchQuery('');
  };

  const handleAddReading = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = searchQuery.trim();
    if (!finalTitle) {
      alert('Inserisci o seleziona il titolo di un fumetto');
      return;
    }

    const savedComicId = selectedComic?.id;
    setIsSaving(true);
    try {
      const readingCategory = selectedComic?.category || (selectedCategory === 'Tutti' ? 'Altro' : selectedCategory);

      await api.createReading({
        comic_id: savedComicId || undefined,
        title: finalTitle,
        year: currentYear,
        month: selectedMonth,
        category: readingCategory,
        rating,
        notes: notes.trim() || undefined
      });

      if (savedComicId) {
        onStatusChange?.(savedComicId, 'Letto');
      }
      onComicsRefresh?.();

      setSearchQuery('');
      setSelectedComic(null);
      setNotes('');
      setRating(5);
      setIsAdding(false);
      loadReadings();
      loadPurchasedComics();
    } catch (e: any) {
      alert('Errore nel salvataggio della lettura: ' + (e.message || 'Errore sconosciuto'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Eliminare questa lettura registrata?')) return;
    try {
      const readingToDelete = readings.find(r => r.id === id);
      await api.deleteReading(id);
      if (readingToDelete?.comic_id) {
        onStatusChange?.(readingToDelete.comic_id, 'Acquistato');
      }
      onComicsRefresh?.();
      loadReadings();
      loadPurchasedComics();
    } catch {
      alert('Errore nella cancellazione');
    }
  };

  const getCategoryBadgeClass = (category?: string) => {
    switch (category) {
      case 'DC':
        return 'bg-[#0284C7]/15 text-[#38BDF8] border-[#0284C7]/35';
      case 'Marvel':
        return 'bg-[#E11D48]/15 text-[#FB7185] border-[#E11D48]/35';
      case 'Manga':
        return 'bg-[#7C3AED]/15 text-[#C084FC] border-[#7C3AED]/35';
      default:
        return 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/35';
    }
  };

  const totalRead = readings.length;
  const countManga = readings.filter(r => r.category === 'Manga').length;
  const countMarvel = readings.filter(r => r.category === 'Marvel').length;
  const countDC = readings.filter(r => r.category === 'DC').length;
  const countAltro = readings.filter(r => r.category !== 'Manga' && r.category !== 'Marvel' && r.category !== 'DC').length;
  const avgRating = totalRead > 0
    ? (readings.reduce((acc, r) => acc + (r.rating || 5), 0) / totalRead).toFixed(1)
    : '0.0';

  return (
    <div className="space-y-5 pb-12">
      {/* Top Header & Reading Summary Strip */}
      <div className="bg-[#1A1D24] border border-[#282B34] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/35 text-[#F59E0B] flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#F3F4F6]">
                Diario delle Letture — {selectedMonth} {currentYear}
              </h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                Cerca direttamente tra tutti i fumetti acquistati nella tua collezione
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
              className="bg-[#13151A] border border-[#2F333E] text-[#F3F4F6] text-xs font-medium px-3 py-2 rounded-lg focus:outline-hidden focus:border-[#F59E0B] cursor-pointer"
            >
              {MONTHS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <button
              onClick={() => setIsAdding(!isAdding)}
              className={`px-3.5 py-2 rounded-lg font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                isAdding
                  ? 'bg-[#22262F] border border-[#323642] text-[#F3F4F6]'
                  : 'bg-[#EA580C] hover:bg-[#F97316] text-white'
              }`}
            >
              {isAdding ? <X className="w-3.5 h-3.5" strokeWidth={2} /> : <Plus className="w-3.5 h-3.5" strokeWidth={2} />}
              <span>{isAdding ? 'Chiudi' : 'Nuova Lettura'}</span>
            </button>
          </div>
        </div>

        {/* Divided Summary Strip */}
        <div className="bg-[#111216] border border-[#252831] rounded-lg grid grid-cols-3 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x divide-[#252831] text-xs">
          <div className="px-3.5 py-2.5 flex items-center justify-between lg:block">
            <span className="text-[#9CA3AF]">Totale letti</span>
            <div className="text-base font-bold text-[#F3F4F6] font-mono lg:mt-0.5">{totalRead}</div>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between lg:block">
            <span className="text-[#38BDF8]">DC Comics</span>
            <div className="text-base font-bold text-[#F3F4F6] font-mono lg:mt-0.5">{countDC}</div>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between lg:block">
            <span className="text-[#FB7185]">Marvel</span>
            <div className="text-base font-bold text-[#F3F4F6] font-mono lg:mt-0.5">{countMarvel}</div>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between lg:block">
            <span className="text-[#C084FC]">Manga</span>
            <div className="text-base font-bold text-[#F3F4F6] font-mono lg:mt-0.5">{countManga}</div>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between lg:block">
            <span className="text-[#4ADE80]">Altro</span>
            <div className="text-base font-bold text-[#F3F4F6] font-mono lg:mt-0.5">{countAltro}</div>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between lg:block">
            <span className="text-[#F59E0B]">Voto medio</span>
            <div className="flex items-center gap-1 lg:mt-0.5">
              <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
              <span className="text-base font-bold text-[#FBBF24] font-mono">{avgRating}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Add Reading Inline Panel */}
      {isAdding && (
        <form onSubmit={handleAddReading} className="bg-[#16181E] p-4 sm:p-5 rounded-xl border border-[#F59E0B]/40 space-y-4">
          <div className="flex items-center justify-between border-b border-[#252831] pb-2.5">
            <h3 className="text-sm font-bold text-[#F3F4F6]">Registra Fumetto Letto</h3>
            <span className="text-xs text-[#9CA3AF] font-mono">
              {purchasedComics.length} disponibili in collezione
            </span>
          </div>

          {selectedComic ? (
            <div className="p-3.5 rounded-xl bg-[#1A1D24] border border-[#F59E0B]/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-15 shrink-0 bg-[#111216] rounded-md border border-[#2F333E] overflow-hidden">
                  {getComicCoverUrl(selectedComic) ? (
                    <img
                      src={getComicCoverUrl(selectedComic)!}
                      alt={selectedComic.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#6B7280]">
                      <BookOpen className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${getCategoryBadgeClass(selectedComic.category)}`}>
                    {selectedComic.category}
                  </span>
                  <h4 className="text-sm font-bold text-[#F3F4F6] truncate mt-1" title={selectedComic.title}>
                    {selectedComic.title} {selectedComic.issue_number ? `#${selectedComic.issue_number}` : ''}
                  </h4>
                  <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#9CA3AF]">
                    <span>{selectedComic.month} {selectedComic.year}</span>
                    <span>•</span>
                    <span>Stato attuale: {selectedComic.status}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClearSelectedComic}
                className="px-3 py-1.5 text-xs font-semibold text-[#F3F4F6] bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] rounded-lg flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Cambia</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-[#D1D5DB] mb-1 flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.75} /> 1. Scegli Categoria
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={e => {
                      setSelectedCategory(e.target.value as CategoryFilter);
                      setIsDropdownOpen(false);
                    }}
                    className="w-full bg-[#13151A] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-xs font-medium focus:outline-hidden focus:border-[#F59E0B] cursor-pointer"
                  >
                    <option value="Tutti">Tutte le categorie ({purchasedComics.length})</option>
                    <option value="Marvel">Marvel Comics ({purchasedComics.filter(c => c.category === 'Marvel').length})</option>
                    <option value="DC">DC Comics ({purchasedComics.filter(c => c.category === 'DC').length})</option>
                    <option value="Manga">Manga ({purchasedComics.filter(c => c.category === 'Manga').length})</option>
                    <option value="Altro">Altro / Graphic Novel ({purchasedComics.filter(c => c.category === 'Altro').length})</option>
                  </select>
                </div>

                <div className="md:col-span-8">
                  <label className="block text-xs font-semibold text-[#D1D5DB] mb-1 flex items-center justify-between">
                    <span>2. Scegli Fumetto dalla Collezione</span>
                    <span className="text-[11px] text-[#F59E0B] font-mono">{filteredComics.length} disponibili</span>
                  </label>
                  <select
                    value=""
                    onChange={e => {
                      const found = purchasedComics.find(c => c.id === Number(e.target.value));
                      if (found) handleSelectComic(found);
                    }}
                    className="w-full bg-[#13151A] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-xs font-medium focus:outline-hidden focus:border-[#F59E0B] cursor-pointer"
                  >
                    <option value="">-- Seleziona il fumetto ({filteredComics.length}) --</option>
                    {filteredComics.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.title} {c.issue_number ? `#${c.issue_number}` : ''} ({c.publisher_name || c.category} • {c.month} {c.year} - {c.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="relative" ref={searchContainerRef}>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Oppure filtra per titolo o inserisci un titolo manuale:
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Cerca per titolo (es. Batman, Berserk, Spider-Man)..."
                    value={searchQuery}
                    onChange={e => {
                      setSearchQuery(e.target.value);
                      setIsDropdownOpen(true);
                    }}
                    onFocus={() => setIsDropdownOpen(true)}
                    className="w-full bg-[#13151A] border border-[#2F333E] rounded-lg pl-9 pr-8 py-2 text-[#F3F4F6] text-xs focus:outline-hidden focus:border-[#F59E0B]"
                  />
                  <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-2" strokeWidth={1.75} />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => { setSearchQuery(''); setIsDropdownOpen(false); }}
                      className="absolute right-2.5 top-2 text-[#6B7280] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                </div>

                {isDropdownOpen && searchQuery.trim() && (
                  <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-[#1A1D24] border border-[#323642] rounded-xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
                    <div className="bg-[#111216] px-3 py-1.5 border-b border-[#252831] text-[11px] text-[#9CA3AF] flex items-center justify-between">
                      <span>{filteredComics.length} fumetti trovati</span>
                      <button
                        type="button"
                        onClick={() => setIsDropdownOpen(false)}
                        className="text-[11px] text-[#F59E0B] hover:underline cursor-pointer"
                      >
                        Usa come titolo manuale
                      </button>
                    </div>
                    {filteredComics.length === 0 ? (
                      <div className="p-3 text-center text-xs text-[#9CA3AF]">
                        Nessun fumetto trovato. Verrà salvato come titolo manuale "{searchQuery}".
                      </div>
                    ) : (
                      <div className="divide-y divide-[#252831]">
                        {filteredComics.slice(0, 20).map(c => {
                          const cover = getComicCoverUrl(c);
                          return (
                            <div
                              key={c.id}
                              onPointerDown={(e) => { e.preventDefault(); handleSelectComic(c); }}
                              onClick={() => handleSelectComic(c)}
                              className="p-2.5 flex items-center gap-3 cursor-pointer hover:bg-[#22262F]"
                            >
                              <div className="w-7 h-10 shrink-0 bg-[#111216] rounded border border-[#2F333E] overflow-hidden flex items-center justify-center">
                                {cover ? (
                                  <img src={cover} alt={c.title} className="w-full h-full object-cover" />
                                ) : (
                                  <BookOpen className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.5} />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-[#F3F4F6] truncate">{c.title} {c.issue_number ? `#${c.issue_number}` : ''}</div>
                                <div className="text-[10px] text-[#9CA3AF] mt-0.5">{c.publisher_name || c.category} • {c.month} {c.year} • {c.status}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
                Valutazione
              </label>
              <div className="flex items-center gap-1.5 bg-[#13151A] border border-[#2F333E] rounded-lg px-3 py-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const isFilled = (hoverRating !== null ? hoverRating : rating) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(null)}
                      className="p-0.5 cursor-pointer"
                      title={`${star} stelle`}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          isFilled ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#4B5563]'
                        }`}
                      />
                    </button>
                  );
                })}
                <span className="text-xs font-mono font-bold text-[#FBBF24] ml-2">
                  {rating}/5
                </span>
              </div>
            </div>

            <div className="sm:col-span-8">
              <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
                Note o impressioni (opzionale)
              </label>
              <input
                type="text"
                placeholder="Es. Finale stupendo, disegni incredibili, volume autoconclusivo..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="w-full bg-[#13151A] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-xs focus:outline-hidden focus:border-[#F59E0B]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#252831]">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3.5 py-2 text-xs text-[#9CA3AF] hover:text-white cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-xs font-semibold bg-[#EA580C] hover:bg-[#F97316] disabled:opacity-50 text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" strokeWidth={2} />
              <span>{isSaving ? 'Salvataggio...' : 'Registra nel Diario'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Readings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {readings.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-[#1A1D24] rounded-xl border border-dashed border-[#2F333E]">
            <BookOpen className="w-8 h-8 mx-auto mb-2 text-[#6B7280]" strokeWidth={1.5} />
            <p className="text-sm font-semibold text-[#F3F4F6]">
              Nessuna lettura registrata per {selectedMonth} {currentYear}
            </p>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Premi "Nuova Lettura" per registrare un fumetto dalla collezione.
            </p>
          </div>
        ) : (
          readings.map((r) => {
            const coverSrc = getComicCoverUrl({ local_cover_path: r.local_cover_path, cover_url: r.cover_url });

            return (
              <div
                key={r.id}
                className="bg-[#1A1D24] border border-[#282B34] hover:border-[#3F4452] p-4 rounded-xl flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getCategoryBadgeClass(r.category)}`}>
                        {r.category || 'Fumetto'}
                      </span>
                      {r.purchase_year && (
                        <span className="text-[10px] text-[#6B7280] font-mono">
                          Acq. {r.purchase_month?.slice(0, 3)} '{r.purchase_year.slice(-2)}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => handleDelete(r.id)}
                      className="text-[#6B7280] hover:text-[#EF4444] p-1 rounded hover:bg-[#EF4444]/10 cursor-pointer"
                      title="Elimina lettura"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>

                  <div className="flex gap-3 mb-3">
                    <div
                      className="w-11 h-16 shrink-0 bg-[#111216] rounded-md border border-[#2F333E] overflow-hidden cursor-pointer"
                      onClick={() => {
                        if (coverSrc) setPreviewCover({ title: r.title, src: coverSrc });
                      }}
                      title={coverSrc ? 'Clicca per ingrandire copertina' : 'Nessuna copertina'}
                    >
                      {coverSrc ? (
                        <img
                          src={coverSrc}
                          alt={r.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#6B7280]">
                          <BookOpen className="w-4 h-4" strokeWidth={1.5} />
                        </div>
                      )}
                    </div>

                    <div className="grow min-w-0">
                      <h4 className="text-sm font-semibold text-[#F3F4F6] line-clamp-2 leading-snug" title={r.title}>
                        {r.title}
                      </h4>

                      {r.issue_number && (
                        <span className="text-[11px] font-mono text-[#9CA3AF] block mt-0.5">
                          Albo #{r.issue_number}
                        </span>
                      )}

                      {r.notes && (
                        <p className="text-xs text-[#9CA3AF] mt-1.5 italic line-clamp-2">
                          "{r.notes}"
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#252831] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < (r.rating || 5) ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#323642]'
                        }`}
                      />
                    ))}
                    <span className="text-[11px] text-[#FBBF24] font-mono font-semibold ml-1.5">
                      {r.rating || 5}/5
                    </span>
                  </div>

                  <span className="text-[#4ADE80] font-semibold inline-flex items-center gap-1 text-[11px] bg-[#16A34A]/15 px-2 py-0.5 rounded border border-[#16A34A]/30">
                    <CheckCircle className="w-3 h-3" strokeWidth={1.75} />
                    <span>Letto</span>
                  </span>
                </div>
              </div>
            );
          })
        )}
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
