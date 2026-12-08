import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SaleRefund, Comic, PurchasedComic, ComicStatus } from '../types';
import { api } from '../api';
import { getComicCoverUrl, handleCoverError } from '../utils/coverHelper';
import {
  DollarSign,
  Plus,
  Trash2,
  Edit2,
  Search,
  Calendar,
  X,
  BookOpen,
  ExternalLink,
  ArrowUpRight,
  Filter,
  Check,
  Layers
} from 'lucide-react';

interface SalesViewProps {
  currentYear: string;
  currentMonth: string;
  onStatusChange?: (id: number, status: ComicStatus) => void;
  onComicsRefresh?: () => void;
  preselectedComic?: Comic | null;
  onClearPreselectedComic?: () => void;
}

const MONTHS = [
  'Tutti i mesi', 'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
];

type CategoryFilter = 'Tutti' | 'Marvel' | 'DC' | 'Manga' | 'Altro';

const CHANNELS = [
  'Vinted',
  'eBay',
  'Wallapop',
  'Subito.it',
  'Fumetteria / Scambio',
  'Privato / Fiera',
  'Altro'
];

function inferCategory(comic: { publisher_name?: string; title?: string }): 'DC' | 'Marvel' | 'Manga' | 'Altro' {
  const p = (comic.publisher_name || '').toLowerCase();
  if (p.includes('dc')) return 'DC';
  if (p.includes('marvel')) return 'Marvel';
  if (p.includes('manga') || p.includes('star') || p.includes('j-pop') || /jujutsu|chainsaw|berserk|one piece|gachiakuta|shangri|inazuma|dragon ball|naruto|bleach|seiya|wistoria/i.test(comic.title || '')) {
    return 'Manga';
  }
  return 'Altro';
}

function buildAutoSaleTitle(list: { title: string; issue_number?: string }[]): string {
  if (list.length === 0) return '';
  if (list.length === 1) {
    return list[0].issue_number ? `${list[0].title} #${list[0].issue_number}` : list[0].title;
  }
  if (list.length === 2) {
    const first = list[0].issue_number ? `${list[0].title} #${list[0].issue_number}` : list[0].title;
    const second = list[1].issue_number ? `${list[1].title} #${list[1].issue_number}` : list[1].title;
    return `${first} + ${second}`;
  }
  const preview = list
    .slice(0, 2)
    .map(c => (c.issue_number ? `${c.title} #${c.issue_number}` : c.title))
    .join(', ');
  return `Lotto ${list.length} fumetti (${preview} + altri ${list.length - 2})`;
}

export const SalesView: React.FC<SalesViewProps> = ({
  currentYear,
  currentMonth,
  onStatusChange,
  onComicsRefresh,
  preselectedComic,
  onClearPreselectedComic
}) => {
  const [sales, setSales] = useState<SaleRefund[]>([]);
  const [comicsCollection, setComicsCollection] = useState<PurchasedComic[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [selectedYear, setSelectedYear] = useState<string>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<string>('Tutti i mesi');
  const [searchFilter, setSearchFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('Tutti');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<SaleRefund | null>(null);
  const [saleType, setSaleType] = useState<'registered' | 'custom'>('registered');

  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('Tutti');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const [comicSearchQuery, setComicSearchQuery] = useState('');
  const [selectedComics, setSelectedComics] = useState<PurchasedComic[]>([]);
  const [bundleTitle, setBundleTitle] = useState('');
  const [isTitleDirty, setIsTitleDirty] = useState(false);
  const [isPriceDirty, setIsPriceDirty] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [saleChannel, setSaleChannel] = useState('Vinted');
  const [saleYear, setSaleYear] = useState(currentYear);
  const [saleMonth, setSaleMonth] = useState(currentMonth);
  const [saleDate, setSaleDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [saleNotes, setSaleNotes] = useState('');
  const [markAsSold, setMarkAsSold] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedComicIds = useMemo(() => new Set(selectedComics.map(c => c.id)), [selectedComics]);
  const totalSelectedPurchasePrice = useMemo(
    () => selectedComics.reduce((acc, c) => acc + (Number(c.purchase_price) || 0), 0),
    [selectedComics]
  );

  const applySelectionUpdate = (
    nextList: PurchasedComic[],
    options?: { forceAutoTitle?: boolean; forceAutoPrice?: boolean }
  ) => {
    setSelectedComics(nextList);
    if (options?.forceAutoTitle || !isTitleDirty) {
      setBundleTitle(buildAutoSaleTitle(nextList));
    }
    if ((options?.forceAutoPrice || !isPriceDirty) && !editingSale) {
      const totalCost = nextList.reduce((acc, c) => acc + (Number(c.purchase_price) || 0), 0);
      setSalePrice(totalCost > 0 ? totalCost.toFixed(2) : '');
    }
  };

  useEffect(() => {
    loadSales();
  }, [selectedYear, selectedMonth]);

  useEffect(() => {
    loadComicsCollection();
  }, []);

  // Pre-fill modal when user triggers "Registra vendita" from Inspector Drawer
  useEffect(() => {
    if (!preselectedComic) return;
    const cat = inferCategory(preselectedComic);
    const mapped: PurchasedComic = {
      id: preselectedComic.id,
      title: preselectedComic.title,
      series: preselectedComic.series,
      issue_number: preselectedComic.issue_number,
      variant_info: preselectedComic.variant_info,
      publisher_id: preselectedComic.publisher_id,
      publisher_name: preselectedComic.publisher_name,
      publisher_color: preselectedComic.publisher_color,
      category: cat,
      year: preselectedComic.year,
      month: preselectedComic.month,
      cover_url: preselectedComic.cover_url,
      local_cover_path: preselectedComic.local_cover_path,
      status: preselectedComic.status,
      channel: preselectedComic.channel,
      purchase_price: preselectedComic.purchase_price || 0,
      isbn: preselectedComic.isbn,
      ean: preselectedComic.ean
    };

    setEditingSale(null);
    setSaleType('registered');
    setSelectedCategory(cat);
    setSelectedComics([mapped]);
    setBundleTitle(buildAutoSaleTitle([mapped]));
    setIsTitleDirty(false);
    setIsPriceDirty(false);
    setComicSearchQuery('');
    setCustomTitle('');
    setSalePrice(mapped.purchase_price > 0 ? mapped.purchase_price.toFixed(2) : '');
    setSaleChannel('Vinted');
    setSaleYear(currentYear);
    setSaleMonth(currentMonth);
    setSaleDate(new Date().toISOString().split('T')[0]);
    setSaleNotes('');
    setMarkAsSold(true);
    setIsDropdownOpen(false);
    setIsModalOpen(true);
    onClearPreselectedComic?.();
  }, [preselectedComic]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadSales = async () => {
    setIsLoading(true);
    try {
      const monthParam = selectedMonth === 'Tutti i mesi' ? undefined : selectedMonth;
      const list = await api.getSales(selectedYear === 'Tutti gli anni' ? undefined : selectedYear, monthParam);
      setSales(list || []);
    } catch (e) {
      console.error('Errore caricamento vendite:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const loadComicsCollection = async () => {
    try {
      let all = await api.getPurchasedComics().catch(() => []);
      if (!all || all.length === 0) {
        const fallback = await api.getComics({}).catch(() => []);
        if (fallback && fallback.length > 0) {
          all = fallback.map(c => ({
            ...c,
            category: inferCategory(c)
          }));
        }
      }
      setComicsCollection(all || []);
    } catch (e) {
      console.error('Errore caricamento collezione:', e);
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

  const filteredComics = useMemo<PurchasedComic[]>(() => {
    let list: PurchasedComic[] = comicsCollection;
    if (selectedCategory !== 'Tutti') {
      list = list.filter(c => c.category === selectedCategory);
    }
    const q = comicSearchQuery.trim().toLowerCase();
    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean);
      list = list.filter(c => {
        const fullString = `${c.title || ''} ${c.series || ''} ${c.issue_number ? '#' + c.issue_number : ''} ${c.variant_info || ''} ${c.publisher_name || ''} ${c.isbn || ''}`.toLowerCase();
        return tokens.every(token => fullString.includes(token));
      });
    }
    return list;
  }, [comicsCollection, selectedCategory, comicSearchQuery]);

  const handleOpenAddModal = () => {
    setEditingSale(null);
    setSaleType('registered');
    setSelectedCategory('Tutti');
    setSelectedComics([]);
    setBundleTitle('');
    setIsTitleDirty(false);
    setIsPriceDirty(false);
    setComicSearchQuery('');
    setCustomTitle('');
    setSalePrice('');
    setSaleChannel('Vinted');
    setSaleYear(currentYear);
    setSaleMonth(currentMonth);
    setSaleDate(new Date().toISOString().split('T')[0]);
    setSaleNotes('');
    setMarkAsSold(true);
    setIsDropdownOpen(false);
    setIsModalOpen(true);
    loadComicsCollection();
  };

  const handleOpenEditModal = (sale: SaleRefund) => {
    setEditingSale(sale);
    setSelectedCategory('Tutti');
    setIsDropdownOpen(false);
    setComicSearchQuery('');

    const ids = sale.comic_ids && sale.comic_ids.length > 0
      ? sale.comic_ids
      : (sale.comic_id ? [sale.comic_id] : []);

    if (ids.length > 0) {
      setSaleType('registered');
      const resolved: PurchasedComic[] = [];
      for (const cid of ids) {
        const fromCollection = comicsCollection.find(c => c.id === cid);
        if (fromCollection) {
          resolved.push(fromCollection);
          continue;
        }
        const fromLinked = sale.linked_comics?.find(c => c.id === cid);
        if (fromLinked) {
          resolved.push({
            id: fromLinked.id,
            title: fromLinked.title,
            series: fromLinked.series,
            issue_number: fromLinked.issue_number,
            variant_info: fromLinked.variant_info,
            category: inferCategory({ title: fromLinked.title }),
            year: sale.year,
            month: sale.month || currentMonth,
            cover_url: fromLinked.cover_url,
            local_cover_path: fromLinked.local_cover_path,
            status: fromLinked.status || 'Venduto',
            channel: 'Altro',
            purchase_price: fromLinked.purchase_price || 0
          });
        }
      }
      setSelectedComics(resolved);
      setBundleTitle(sale.title);
      setIsTitleDirty(true);
      setIsPriceDirty(true);
      if (resolved.length === 1 && resolved[0].category) {
        setSelectedCategory(resolved[0].category);
      }
      setMarkAsSold(true);
    } else {
      setSaleType('custom');
      setSelectedComics([]);
      setBundleTitle('');
      setCustomTitle(sale.title);
      setIsTitleDirty(true);
      setIsPriceDirty(true);
      setMarkAsSold(false);
    }

    setSalePrice(sale.price.toString());
    setSaleChannel(sale.channel || 'Vinted');
    setSaleYear(sale.year || currentYear);
    setSaleMonth(sale.month || currentMonth);
    setSaleDate(sale.date || (sale.created_at ? sale.created_at.split(' ')[0] : ''));
    setSaleNotes(sale.notes || '');
    setIsModalOpen(true);
    loadComicsCollection();
  };

  const handleAddComic = (comic: PurchasedComic) => {
    if (selectedComicIds.has(comic.id)) return;
    applySelectionUpdate([...selectedComics, comic]);
  };

  const handleToggleComic = (comic: PurchasedComic) => {
    if (selectedComicIds.has(comic.id)) {
      applySelectionUpdate(selectedComics.filter(c => c.id !== comic.id));
    } else {
      applySelectionUpdate([...selectedComics, comic]);
    }
  };

  const handleRemoveComic = (comicId: number) => {
    applySelectionUpdate(selectedComics.filter(c => c.id !== comicId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saleType === 'registered' && selectedComics.length === 0 && !comicSearchQuery.trim() && !bundleTitle.trim()) {
      alert('Seleziona almeno un fumetto dalla collezione oppure usa "Fumetto Non Registrato".');
      return;
    }

    const finalTitle = saleType === 'registered'
      ? (bundleTitle.trim() || buildAutoSaleTitle(selectedComics) || comicSearchQuery.trim())
      : customTitle.trim();

    if (!finalTitle) {
      alert('Inserisci il titolo della vendita.');
      return;
    }

    const priceNum = parseFloat(salePrice.replace(',', '.'));
    if (isNaN(priceNum) || priceNum < 0) {
      alert('Inserisci un prezzo di vendita valido.');
      return;
    }

    setIsSubmitting(true);
    try {
      const comicIds = saleType === 'registered' ? selectedComics.map(c => c.id) : [];
      const shouldMarkAsSold = saleType === 'registered' && comicIds.length > 0 && markAsSold;

      const payload = {
        title: finalTitle,
        price: priceNum,
        channel: saleChannel,
        year: saleYear,
        month: saleMonth,
        date: saleDate,
        notes: saleNotes.trim() || undefined,
        comic_id: comicIds[0] ?? null,
        comic_ids: comicIds,
        markAsSold: shouldMarkAsSold
      };

      const oldIds = editingSale
        ? (editingSale.comic_ids && editingSale.comic_ids.length > 0
            ? editingSale.comic_ids
            : (editingSale.comic_id ? [editingSale.comic_id] : []))
        : [];

      if (editingSale) {
        await api.updateSale(editingSale.id, payload);
      } else {
        await api.createSale(payload);
      }

      if (editingSale) {
        oldIds
          .filter(cid => !comicIds.includes(cid))
          .forEach(cid => onStatusChange?.(cid, 'Acquistato'));
      }
      if (shouldMarkAsSold) {
        comicIds.forEach(cid => onStatusChange?.(cid, 'Venduto'));
      }
      onComicsRefresh?.();

      setIsModalOpen(false);
      loadSales();
      loadComicsCollection();
    } catch (err: any) {
      alert(err.message || 'Errore durante il salvataggio della vendita');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number, title: string) => {
    if (!window.confirm(`Sei sicuro di voler eliminare la vendita di "${title}"?`)) return;
    try {
      const saleToDelete = sales.find(s => s.id === id);
      await api.deleteSale(id);
      const linkedIds = saleToDelete?.comic_ids && saleToDelete.comic_ids.length > 0
        ? saleToDelete.comic_ids
        : (saleToDelete?.comic_id ? [saleToDelete.comic_id] : []);
      linkedIds.forEach(cid => onStatusChange?.(cid, 'Acquistato'));
      onComicsRefresh?.();
      loadSales();
      loadComicsCollection();
    } catch (e: any) {
      alert(e.message || 'Errore durante la cancellazione');
    }
  };

  const filteredSales = useMemo(() => {
    return sales.filter(s => {
      const q = searchFilter.trim().toLowerCase();
      const linkedTitles = (s.linked_comics || []).map(c => c.title.toLowerCase()).join(' ');
      const matchesSearch = !q ||
        s.title.toLowerCase().includes(q) ||
        linkedTitles.includes(q) ||
        (s.channel && s.channel.toLowerCase().includes(q)) ||
        (s.notes && s.notes.toLowerCase().includes(q));

      const matchesChannel = channelFilter === 'Tutti' || s.channel === channelFilter;
      return matchesSearch && matchesChannel;
    });
  }, [sales, searchFilter, channelFilter]);

  const stats = useMemo(() => {
    const totalRevenue = filteredSales.reduce((acc, s) => acc + s.price, 0);
    const count = filteredSales.length;
    const totalVolumes = filteredSales.reduce(
      (acc, s) => acc + Math.max(1, s.comic_ids?.length || s.comics_count || 1),
      0
    );

    let totalProfit = 0;
    let itemsWithPurchasePrice = 0;
    filteredSales.forEach(s => {
      if (s.purchase_price !== undefined && s.purchase_price !== null && s.purchase_price > 0) {
        totalProfit += (s.price - s.purchase_price);
        itemsWithPurchasePrice++;
      }
    });

    const channelCounts: Record<string, number> = {};
    filteredSales.forEach(s => {
      const ch = s.channel || 'Altro';
      channelCounts[ch] = (channelCounts[ch] || 0) + 1;
    });
    let topChannel = 'Nessuno';
    let maxCount = 0;
    Object.entries(channelCounts).forEach(([ch, cnt]) => {
      if (cnt > maxCount) {
        maxCount = cnt;
        topChannel = ch;
      }
    });

    return { totalRevenue, count, totalVolumes, totalProfit, itemsWithPurchasePrice, topChannel };
  }, [filteredSales]);

  const getChannelBadgeColor = (ch: string) => {
    switch (ch) {
      case 'Vinted':
        return 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/35';
      case 'eBay':
        return 'bg-[#0284C7]/15 text-[#38BDF8] border-[#0284C7]/35';
      case 'Wallapop':
        return 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/35';
      case 'Subito.it':
        return 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/35';
      case 'Fumetteria / Scambio':
        return 'bg-[#7C3AED]/15 text-[#C084FC] border-[#7C3AED]/35';
      default:
        return 'bg-[#22262F] text-[#D1D5DB] border-[#323642]';
    }
  };

  return (
    <div className="space-y-5 pb-16">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#1A1D24] border border-[#282B34] p-4 sm:p-5 rounded-xl">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#16A34A]/15 border border-[#16A34A]/35 text-[#4ADE80] flex items-center justify-center shrink-0">
            <DollarSign className="w-4.5 h-4.5" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <span>Registro Vendite &amp; Rimborsi</span>
              <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-[#111216] text-[#4ADE80] border border-[#252831]">
                {filteredSales.length} {filteredSales.length === 1 ? 'vendita' : 'vendite'}
              </span>
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Traccia i fumetti ceduti su Vinted, eBay o privati con calcolo automatico del margine
            </p>
          </div>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="px-4 py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={2} />
          <span>Registra Nuova Vendita</span>
        </button>
      </div>

      {/* Single Divided Financial Ticker Strip */}
      <div className="bg-[#1A1D24] border border-[#282B34] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#282B34]">
        <div className="px-4 py-3.5">
          <div className="text-xs text-[#9CA3AF] font-medium">Totale incassato</div>
          <div className="text-lg font-bold text-[#4ADE80] font-mono mt-0.5">
            +€ {stats.totalRevenue.toFixed(2).replace('.', ',')}
          </div>
        </div>

        <div className="px-4 py-3.5">
          <div className="text-xs text-[#9CA3AF] font-medium">Fumetti venduti</div>
          <div className="text-lg font-bold text-[#F3F4F6] font-mono mt-0.5">
            {stats.totalVolumes}{' '}
            <span className="text-xs font-sans font-normal text-[#9CA3AF]">
              {stats.totalVolumes === stats.count
                ? 'volumi'
                : `volumi in ${stats.count} ${stats.count === 1 ? 'vendita' : 'vendite'}`}
            </span>
          </div>
        </div>

        <div className="px-4 py-3.5">
          <div className="text-xs text-[#9CA3AF] font-medium">Margine netto</div>
          <div className={`text-lg font-bold font-mono mt-0.5 ${stats.totalProfit >= 0 ? 'text-[#F59E0B]' : 'text-[#EF4444]'}`}>
            {stats.totalProfit >= 0 ? '+' : ''}€ {stats.totalProfit.toFixed(2).replace('.', ',')}
            <span className="text-[11px] font-sans font-normal text-[#9CA3AF] ml-1.5">
              (su {stats.itemsWithPurchasePrice})
            </span>
          </div>
        </div>

        <div className="px-4 py-3.5">
          <div className="text-xs text-[#9CA3AF] font-medium">Canale principale</div>
          <div className="text-base font-bold text-[#F3F4F6] truncate mt-1">
            {stats.topChannel}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1A1D24] border border-[#282B34] p-3 rounded-xl">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs font-semibold text-[#F3F4F6] focus:outline-hidden focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="Tutti gli anni">Tutti gli anni</option>
            <option value="2026">2026</option>
            <option value="2025">2025</option>
            <option value="2024">2024</option>
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs font-medium text-[#D1D5DB] focus:outline-hidden focus:border-[#F59E0B] cursor-pointer"
          >
            {MONTHS.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs font-medium text-[#D1D5DB] focus:outline-hidden focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="Tutti">Tutti i canali</option>
            {CHANNELS.map(ch => (
              <option key={ch} value={ch}>{ch}</option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
          <input
            type="text"
            placeholder="Cerca titolo, canale, note..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full pl-8.5 pr-7 py-1.5 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
          />
          {searchFilter && (
            <button
              onClick={() => setSearchFilter('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-white"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>

      {/* Sales List */}
      {isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-[#1A1D24] border border-[#282B34] animate-pulse" />
          ))}
        </div>
      ) : filteredSales.length === 0 ? (
        <div className="text-center py-14 px-4 bg-[#1A1D24] rounded-xl border border-dashed border-[#2F333E]">
          <div className="w-11 h-11 rounded-xl bg-[#16181E] border border-[#282B34] text-[#6B7280] flex items-center justify-center mx-auto mb-3">
            <DollarSign className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <h3 className="text-sm font-semibold text-[#F3F4F6] mb-1">Nessuna vendita registrata</h3>
          <p className="text-xs text-[#9CA3AF] max-w-sm mx-auto mb-4">
            Non ci sono vendite per i filtri selezionati. Puoi registrare vendite dalla tua libreria o articoli esterni.
          </p>
          <button
            onClick={handleOpenAddModal}
            className="px-4 py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2} />
            <span>Aggiungi la prima vendita</span>
          </button>
        </div>
      ) : (
        <div className="bg-[#1A1D24] border border-[#282B34] rounded-xl divide-y divide-[#252831]">
          {filteredSales.map((sale) => {
            const hasPurchase = sale.purchase_price !== undefined && sale.purchase_price !== null && sale.purchase_price > 0;
            const profit = hasPurchase ? (sale.price - (sale.purchase_price || 0)) : null;
            const linkedCount = sale.comic_ids?.length || (sale.comic_id ? 1 : 0);
            const isBundle = linkedCount > 1;

            return (
              <div
                key={sale.id}
                className="p-3.5 sm:px-4 hover:bg-[#22262F]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="relative w-11 h-16 rounded-md bg-[#111216] border border-[#2F333E] overflow-hidden shrink-0 flex items-center justify-center">
                    {linkedCount > 0 && (sale.cover_url || sale.local_cover_path) ? (
                      <img
                        src={getComicCoverUrl({ cover_url: sale.cover_url || undefined, local_cover_path: sale.local_cover_path || undefined }) || undefined}
                        alt={sale.title}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          handleCoverError(e, { cover_url: sale.cover_url || undefined, local_cover_path: sale.local_cover_path || undefined }, () => {
                            (e.target as HTMLElement).style.display = 'none';
                          });
                        }}
                      />
                    ) : (
                      <BookOpen className="w-4.5 h-4.5 text-[#6B7280]" strokeWidth={1.5} />
                    )}
                    {isBundle && (
                      <span className="absolute bottom-0.5 right-0.5 px-1 py-px rounded bg-[#111216]/90 border border-[#F59E0B]/50 text-[10px] font-mono font-bold text-[#F59E0B]">
                        ×{linkedCount}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-[#F3F4F6] truncate max-w-md">
                        {sale.title}
                      </h4>
                      {isBundle ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30 font-mono">
                          <Layers className="w-3 h-3" strokeWidth={1.75} />
                          Lotto · {linkedCount} fumetti
                        </span>
                      ) : linkedCount === 1 ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30">
                          Collezione
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#22262F] text-[#9CA3AF] border border-[#323642]">
                          Esterno
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getChannelBadgeColor(sale.channel)}`}>
                        {sale.channel || 'Vinted'}
                      </span>
                    </div>

                    {isBundle && sale.linked_comics && sale.linked_comics.length > 0 && (
                      <p className="text-[11px] text-[#D1D5DB] truncate max-w-xl mt-0.5">
                        {sale.linked_comics
                          .map(c => (c.issue_number ? `${c.title} #${c.issue_number}` : c.title))
                          .join(' · ')}
                      </p>
                    )}

                    <div className="flex items-center gap-3 text-xs text-[#9CA3AF] mt-1 flex-wrap">
                      <span className="flex items-center gap-1 font-mono text-[11px]">
                        <Calendar className="w-3 h-3 text-[#6B7280]" strokeWidth={1.75} />
                        {sale.date ? new Date(sale.date).toLocaleDateString('it-IT') : `${sale.month || ''} ${sale.year}`}
                      </span>

                      {hasPurchase && (
                        <span className="text-[11px] text-[#9CA3AF]">
                          {isBundle ? 'Pagato tot:' : 'Pagato:'}{' '}
                          <strong className="text-[#D1D5DB] font-mono">€ {sale.purchase_price?.toFixed(2).replace('.', ',')}</strong>
                        </span>
                      )}

                      {sale.notes && (
                        <span className="text-[11px] text-[#6B7280] italic truncate max-w-xs">
                          "{sale.notes}"
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#252831]">
                  <div className="text-right">
                    <div className="text-base font-bold text-[#4ADE80] font-mono">
                      +€ {sale.price.toFixed(2).replace('.', ',')}
                    </div>
                    {profit !== null && (
                      <div className={`text-[11px] font-mono flex items-center justify-end gap-0.5 ${profit >= 0 ? 'text-[#F59E0B]' : 'text-[#EF4444]'}`}>
                        <ArrowUpRight className="w-3 h-3" strokeWidth={1.75} />
                        <span>{profit >= 0 ? '+' : ''}€ {profit.toFixed(2).replace('.', ',')} netto</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEditModal(sale)}
                      className="p-2 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#22262F] cursor-pointer"
                      title="Modifica vendita"
                    >
                      <Edit2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      onClick={() => handleDelete(sale.id, sale.title)}
                      className="p-2 rounded-lg text-[#9CA3AF] hover:text-[#EF4444] hover:bg-[#EF4444]/10 cursor-pointer"
                      title="Elimina vendita"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Add / Edit Sale */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-lg bg-[#16181E] border border-[#2F333E] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-[#252831] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-[#16A34A]/15 border border-[#16A34A]/35 text-[#4ADE80]">
                  <DollarSign className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6]">
                    {editingSale ? 'Modifica Vendita' : 'Registra Nuova Vendita'}
                  </h3>
                  <p className="text-xs text-[#9CA3AF]">
                    Registra l'incasso e collega uno o più albi della tua collezione
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#22262F] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
              {!editingSale && (
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#111216] rounded-lg border border-[#252831] text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setSaleType('registered');
                    }}
                    className={`py-2 px-3 rounded-md font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                      saleType === 'registered'
                        ? 'bg-[#22262F] text-[#F3F4F6] border border-[#323642]'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.75} />
                    <span>Dalla mia Collezione</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSaleType('custom');
                      setSelectedComics([]);
                      setBundleTitle('');
                      setIsDropdownOpen(false);
                    }}
                    className={`py-2 px-3 rounded-md font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                      saleType === 'custom'
                        ? 'bg-[#22262F] text-[#F3F4F6] border border-[#323642]'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#9CA3AF]" strokeWidth={1.75} />
                    <span>Fumetto Non Registrato</span>
                  </button>
                </div>
              )}

              {saleType === 'registered' ? (
                <div className="space-y-3">
                  {/* Always-available Multi-Comic Picker */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                    <div className="md:col-span-5">
                      <label className="block text-xs font-semibold text-[#D1D5DB] mb-1 flex items-center gap-1">
                        <Filter className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.75} /> 1. Categoria
                      </label>
                      <select
                        value={selectedCategory}
                        onChange={e => {
                          setSelectedCategory(e.target.value as CategoryFilter);
                          setIsDropdownOpen(false);
                        }}
                        className="w-full bg-[#13151A] border border-[#2F333E] rounded-lg px-2.5 py-2 text-[#F3F4F6] text-xs font-medium focus:outline-hidden focus:border-[#F59E0B] cursor-pointer"
                      >
                        <option value="Tutti">Tutte ({comicsCollection.length})</option>
                        <option value="Marvel">Marvel Comics ({comicsCollection.filter(c => c.category === 'Marvel').length})</option>
                        <option value="DC">DC Comics ({comicsCollection.filter(c => c.category === 'DC').length})</option>
                        <option value="Manga">Manga ({comicsCollection.filter(c => c.category === 'Manga').length})</option>
                        <option value="Altro">Altro ({comicsCollection.filter(c => c.category === 'Altro').length})</option>
                      </select>
                    </div>

                    <div className="md:col-span-7">
                      <label className="block text-xs font-semibold text-[#D1D5DB] mb-1 flex items-center justify-between">
                        <span>2. Aggiungi dalla Collezione</span>
                        <span className="text-[11px] text-[#F59E0B] font-mono">{filteredComics.length}</span>
                      </label>
                      <select
                        value=""
                        onChange={e => {
                          const found = comicsCollection.find(c => c.id === Number(e.target.value));
                          if (found) handleAddComic(found);
                        }}
                        className="w-full bg-[#13151A] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-xs font-medium focus:outline-hidden focus:border-[#F59E0B] cursor-pointer"
                      >
                        <option value="">
                          {selectedComics.length > 0
                            ? `-- Aggiungi altro fumetto (${filteredComics.length}) --`
                            : `-- Seleziona dalla lista (${filteredComics.length}) --`}
                        </option>
                        {filteredComics.map(c => {
                          const alreadyPicked = selectedComicIds.has(c.id);
                          return (
                            <option key={c.id} value={c.id} disabled={alreadyPicked}>
                              {alreadyPicked ? '[Selezionato] ' : ''}
                              {c.title} {c.issue_number ? '#' + c.issue_number : ''} ({c.publisher_name || c.category} • {c.month} {c.year} - {c.status})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>

                  {/* Multi-select Search Filter */}
                  <div className="relative" ref={searchContainerRef}>
                    <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                      Cerca e seleziona uno o più titoli:
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Cerca per titolo (es. Batman, Berserk, Spider-Man)..."
                        value={comicSearchQuery}
                        onChange={e => {
                          setComicSearchQuery(e.target.value);
                          setIsDropdownOpen(true);
                        }}
                        onFocus={() => setIsDropdownOpen(true)}
                        className="w-full bg-[#13151A] border border-[#2F333E] rounded-lg pl-9 pr-8 py-2 text-[#F3F4F6] text-xs focus:outline-hidden focus:border-[#F59E0B]"
                      />
                      <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-2" strokeWidth={1.75} />

                      {comicSearchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setComicSearchQuery('');
                            setIsDropdownOpen(false);
                          }}
                          className="absolute right-2.5 top-2 text-[#6B7280] hover:text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>

                    {isDropdownOpen && comicSearchQuery.trim() && (
                      <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-[#1A1D24] border border-[#323642] rounded-xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
                        <div className="bg-[#111216] px-3 py-1.5 border-b border-[#252831] text-[11px] text-[#9CA3AF] flex items-center justify-between gap-2">
                          <span className="font-mono">
                            {filteredComics.length} trovati · {selectedComics.length} selezionati
                          </span>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setSaleType('custom');
                                setCustomTitle(comicSearchQuery);
                                setIsDropdownOpen(false);
                              }}
                              className="text-[11px] text-[#F59E0B] hover:underline cursor-pointer"
                            >
                              Usa come esterno
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsDropdownOpen(false)}
                              className="text-[11px] text-[#D1D5DB] hover:text-white font-semibold cursor-pointer"
                            >
                              Chiudi
                            </button>
                          </div>
                        </div>
                        {filteredComics.length === 0 ? (
                          <div className="p-3 text-center text-xs text-[#9CA3AF]">
                            Nessun fumetto trovato. Usa "Fumetto Non Registrato" per articoli esterni.
                          </div>
                        ) : (
                          <div className="divide-y divide-[#252831]">
                            {filteredComics.slice(0, 25).map((comic: PurchasedComic) => {
                              const cover = getComicCoverUrl(comic);
                              const isSelected = selectedComicIds.has(comic.id);
                              return (
                                <div
                                  key={comic.id}
                                  onPointerDown={(e) => {
                                    e.preventDefault();
                                    handleToggleComic(comic);
                                  }}
                                  className={`p-2.5 flex items-center gap-3 cursor-pointer transition-colors ${
                                    isSelected ? 'bg-[#F59E0B]/10 hover:bg-[#F59E0B]/15' : 'hover:bg-[#22262F]'
                                  }`}
                                >
                                  <div
                                    className={`w-4.5 h-4.5 rounded border shrink-0 flex items-center justify-center ${
                                      isSelected
                                        ? 'bg-[#16A34A] border-[#16A34A] text-white'
                                        : 'bg-[#111216] border-[#3F4452]'
                                    }`}
                                  >
                                    {isSelected && <Check className="w-3 h-3" strokeWidth={2.5} />}
                                  </div>

                                  <div className="w-7 h-10 shrink-0 bg-[#111216] rounded border border-[#2F333E] overflow-hidden flex items-center justify-center">
                                    {cover ? (
                                      <img
                                        src={cover}
                                        alt={comic.title}
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                          handleCoverError(e, comic, () => {
                                            (e.currentTarget as HTMLElement).style.display = 'none';
                                          });
                                        }}
                                      />
                                    ) : (
                                      <BookOpen className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.5} />
                                    )}
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs font-semibold text-[#F3F4F6] truncate">
                                      {comic.title} {comic.issue_number ? `#${comic.issue_number}` : ''}
                                    </div>
                                    <div className="text-[10px] text-[#9CA3AF] mt-0.5 flex items-center gap-2">
                                      <span>{comic.publisher_name || comic.category} • {comic.month} {comic.year} • {comic.status}</span>
                                    </div>
                                  </div>

                                  {comic.purchase_price > 0 && (
                                    <span className="text-[11px] font-mono text-[#4ADE80] shrink-0">
                                      € {comic.purchase_price.toFixed(2).replace('.', ',')}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Selected Comics Tray */}
                  {selectedComics.length > 0 && (
                    <div className="rounded-xl bg-[#1A1D24] border border-[#2F333E] overflow-hidden">
                      <div className="px-3 py-2 bg-[#111216] border-b border-[#252831] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#F3F4F6]">
                            Fumetti inclusi ({selectedComics.length})
                          </span>
                          {totalSelectedPurchasePrice > 0 && (
                            <span className="text-[11px] text-[#9CA3AF]">
                              Acquisto tot:{' '}
                              <strong className="text-[#4ADE80] font-mono">
                                € {totalSelectedPurchasePrice.toFixed(2).replace('.', ',')}
                              </strong>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {totalSelectedPurchasePrice > 0 &&
                            salePrice !== totalSelectedPurchasePrice.toFixed(2) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSalePrice(totalSelectedPurchasePrice.toFixed(2));
                                  setIsPriceDirty(false);
                                }}
                                className="px-2 py-0.5 rounded bg-[#16A34A]/15 hover:bg-[#16A34A]/25 border border-[#16A34A]/35 text-[11px] font-mono text-[#4ADE80] cursor-pointer"
                              >
                                Usa somma (€ {totalSelectedPurchasePrice.toFixed(2).replace('.', ',')})
                              </button>
                            )}
                          {selectedComics.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsTitleDirty(false);
                                setIsPriceDirty(false);
                                applySelectionUpdate([], { forceAutoTitle: true, forceAutoPrice: true });
                              }}
                              className="text-[11px] text-[#9CA3AF] hover:text-[#EF4444] cursor-pointer"
                            >
                              Svuota
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="max-h-44 overflow-y-auto divide-y divide-[#252831]">
                        {selectedComics.map((comic) => {
                          const cover = getComicCoverUrl(comic);
                          return (
                            <div
                              key={comic.id}
                              className="px-3 py-2 flex items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-11 shrink-0 bg-[#111216] rounded border border-[#2F333E] overflow-hidden flex items-center justify-center">
                                  {cover ? (
                                    <img
                                      src={cover}
                                      alt={comic.title}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        handleCoverError(e, comic, () => {
                                          (e.currentTarget as HTMLElement).style.display = 'none';
                                        });
                                      }}
                                    />
                                  ) : (
                                    <BookOpen className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.5} />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`px-1.5 py-px rounded text-[10px] font-semibold border ${getCategoryBadgeClass(comic.category)}`}>
                                      {comic.category}
                                    </span>
                                    <span className="text-xs font-semibold text-[#F3F4F6] truncate">
                                      {comic.title} {comic.issue_number ? `#${comic.issue_number}` : ''}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-[#9CA3AF] mt-0.5 flex items-center gap-2">
                                    <span>{comic.month} {comic.year}</span>
                                    <span>•</span>
                                    <span>
                                      Pagato:{' '}
                                      <strong className="text-[#4ADE80] font-mono">
                                        € {(comic.purchase_price || 0).toFixed(2).replace('.', ',')}
                                      </strong>
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRemoveComic(comic.id)}
                                title="Rimuovi dalla vendita"
                                className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#EF4444] hover:bg-[#EF4444]/10 shrink-0 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Editable Bundle / Sale Title */}
                  {selectedComics.length > 0 && (
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#D1D5DB] flex items-center justify-between">
                        <span>Titolo vendita {selectedComics.length > 1 ? '/ Nome lotto' : ''} *</span>
                        {isTitleDirty && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsTitleDirty(false);
                              setBundleTitle(buildAutoSaleTitle(selectedComics));
                            }}
                            className="text-[11px] font-normal text-[#F59E0B] hover:underline cursor-pointer"
                          >
                            Ripristina automatico
                          </button>
                        )}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Es. Lotto Daredevil 1-5"
                        value={bundleTitle}
                        onChange={(e) => {
                          setBundleTitle(e.target.value);
                          setIsTitleDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
                      />
                    </div>
                  )}

                  {selectedComics.length > 0 && (
                    <label className="flex items-center gap-2 pt-1 text-xs text-[#D1D5DB] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={markAsSold}
                        onChange={(e) => setMarkAsSold(e.target.checked)}
                        className="rounded bg-[#13151A] border-[#2F333E] accent-[#16A34A] w-4 h-4"
                      />
                      <span>
                        {selectedComics.length === 1
                          ? <>Segna lo stato di questo fumetto come <strong>"Venduto"</strong> in archivio</>
                          : <>Segna tutti i <strong>{selectedComics.length} fumetti</strong> selezionati come <strong>"Venduto"</strong> in archivio</>}
                      </span>
                    </label>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#D1D5DB]">
                    Titolo del Fumetto Venduto *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Es. Berserk Deluxe 1, Spider-Man Variant, ecc."
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-semibold text-[#D1D5DB] block mb-1">
                    {saleType === 'registered' && selectedComics.length > 1
                      ? 'Prezzo Totale di Vendita (€) *'
                      : 'Prezzo di Vendita (€) *'}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280] text-xs">€</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      placeholder="0.00"
                      value={salePrice}
                      onChange={(e) => {
                        setSalePrice(e.target.value);
                        setIsPriceDirty(true);
                      }}
                      className="w-full pl-7 pr-3 py-2 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs font-mono font-bold text-[#4ADE80] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#D1D5DB] block mb-1">
                    Canale di Vendita
                  </label>
                  <select
                    value={saleChannel}
                    onChange={(e) => setSaleChannel(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs text-[#F3F4F6] focus:outline-hidden focus:border-[#F59E0B]"
                  >
                    {CHANNELS.map(ch => (
                      <option key={ch} value={ch}>{ch}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#D1D5DB] block mb-1">
                    Data Vendita
                  </label>
                  <input
                    type="date"
                    value={saleDate}
                    onChange={(e) => {
                      setSaleDate(e.target.value);
                      if (e.target.value) {
                        const d = new Date(e.target.value);
                        setSaleYear(d.getFullYear().toString());
                        const mName = MONTHS[d.getMonth() + 1];
                        if (mName) setSaleMonth(mName);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs text-[#F3F4F6] focus:outline-hidden focus:border-[#F59E0B]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#D1D5DB] block mb-1">
                    Anno Contabile
                  </label>
                  <select
                    value={saleYear}
                    onChange={(e) => setSaleYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs text-[#F3F4F6] focus:outline-hidden focus:border-[#F59E0B]"
                  >
                    <option value="2026">2026</option>
                    <option value="2025">2025</option>
                    <option value="2024">2024</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#D1D5DB] block mb-1">
                    Mese Contabile
                  </label>
                  <select
                    value={saleMonth}
                    onChange={(e) => setSaleMonth(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs text-[#F3F4F6] focus:outline-hidden focus:border-[#F59E0B]"
                  >
                    {MONTHS.filter(m => m !== 'Tutti i mesi').map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#D1D5DB] block mb-1">
                  Note Opzionali
                </label>
                <textarea
                  rows={2}
                  placeholder="Es. Spedizione inclusa, acquirente, note sul pacco..."
                  value={saleNotes}
                  onChange={(e) => setSaleNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#13151A] border border-[#2F333E] text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B] resize-none"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#252831]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-[#9CA3AF] hover:text-white hover:bg-[#22262F] cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'Salvataggio...' : editingSale ? 'Aggiorna Vendita' : 'Registra Vendita'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
