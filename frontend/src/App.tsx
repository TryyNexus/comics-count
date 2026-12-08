import React, { useState, useEffect } from 'react';
import { Comic, Publisher, MonthlySummary, ComicStatus, User } from './types';
import { api, authStorage } from './api';
import { KPIBanner } from './components/KPIBanner';
import { ComicsGrid } from './components/ComicsGrid';
import { AccountingTable } from './components/AccountingTable';
import { DashboardView } from './components/DashboardView';
import { ReadingsView } from './components/ReadingsView';
import { SalesView } from './components/SalesView';
import { ComicInspectorDrawer } from './components/ComicInspectorDrawer';
import { AddEditComicModal } from './components/AddEditComicModal';
import { ImportExportModal } from './components/ImportExportModal';
import { MobileAppModal } from './components/MobileAppModal';
import { MonthYearPickerModal } from './components/MonthYearPickerModal';
import { AuthModal } from './components/AuthModal';
import {
  LayoutGrid,
  Table,
  BarChart3,
  Tag,
  BookOpen,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar,
  Sparkles,
  Loader2,
  Smartphone,
  LogOut,
  User as UserIcon,
  Database,
  PanelRight
} from 'lucide-react';

const MONTHS = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
];

const YEARS = ['2023', '2024', '2025', '2026', '2027'];

type ActiveTab = 'table' | 'grid' | 'dashboard' | 'sales' | 'readings';

export function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(() => authStorage.getUser());
  const [isAuthChecking, setIsAuthChecking] = useState(() => !authStorage.getToken());

  const [currentYear, setCurrentYear] = useState<string>(() => localStorage.getItem('comics_count_year') || '2026');
  const [currentMonth, setCurrentMonth] = useState<string>(() => localStorage.getItem('comics_count_month') || 'Gennaio');

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const saved = localStorage.getItem('comics_count_tab');
    if (saved && ['table', 'grid', 'dashboard', 'sales', 'readings'].includes(saved)) {
      return saved as ActiveTab;
    }
    return 'table';
  });

  useEffect(() => {
    localStorage.setItem('comics_count_year', currentYear);
  }, [currentYear]);

  useEffect(() => {
    localStorage.setItem('comics_count_month', currentMonth);
  }, [currentMonth]);

  useEffect(() => {
    localStorage.setItem('comics_count_tab', activeTab);
  }, [activeTab]);

  const [comics, setComics] = useState<Comic[]>([]);
  const [publishers, setPublishers] = useState<Publisher[]>([]);
  const [summary, setSummary] = useState<MonthlySummary | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEnrichingHvc, setIsEnrichingHvc] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'connected' | 'connecting' | 'disconnected'>('connecting');

  // Right Inspector Drawer State
  const [selectedComicId, setSelectedComicId] = useState<number | null>(null);
  const [isDesktopInspectorOpen, setIsDesktopInspectorOpen] = useState<boolean>(() => {
    return localStorage.getItem('comics_count_tab') === 'grid';
  });
  const [isOverlayInspectorOpen, setIsOverlayInspectorOpen] = useState<boolean>(false);
  const [comicToSell, setComicToSell] = useState<Comic | null>(null);

  // Modals State
  const [isAddEditOpen, setIsAddEditOpen] = useState(false);
  const [comicToEdit, setComicToEdit] = useState<Comic | null>(null);
  const [isImportExportOpen, setIsImportExportOpen] = useState(false);
  const [isMobileModalOpen, setIsMobileModalOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAuthModalDismissed, setIsAuthModalDismissed] = useState(false);

  useEffect(() => {
    checkCurrentUser();
  }, []);

  const checkCurrentUser = async () => {
    try {
      const user = await api.getMe();
      setCurrentUser(user);
    } catch {
      setCurrentUser(null);
    } finally {
      setIsAuthChecking(false);
    }
  };

  const handleLogout = () => {
    api.logout();
    setCurrentUser(null);
    setIsAuthModalDismissed(false);
    setIsAuthModalOpen(true);
    setComics([]);
    setSummary(null);
    setSelectedComicId(null);
  };

  useEffect(() => {
    if (currentUser) {
      loadPublishers();
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      loadComicsAndSummary();
    }
  }, [currentUser, currentYear, currentMonth]);

  // Real-time synchronization stream (SSE)
  useEffect(() => {
    if (!currentUser) return;

    const unsubscribe = api.subscribeToSyncEvents(
      (event) => {
        if (event.type === 'comic_created') {
          const newComic = event.data.comic;
          if (newComic && String(newComic.year) === String(currentYear) && newComic.month === currentMonth) {
            setComics(prev => {
              if (prev.some(c => c.id === newComic.id)) return prev;
              return [newComic, ...prev];
            });
            api.getSummary(currentYear, currentMonth).then(setSummary);
          }
        } else if (event.type === 'comic_updated') {
          const updatedComic = event.data.comic;
          if (updatedComic) {
            if (String(updatedComic.year) === String(currentYear) && updatedComic.month === currentMonth) {
              setComics(prev => {
                const exists = prev.some(c => c.id === updatedComic.id);
                if (exists) {
                  return prev.map(c => c.id === updatedComic.id ? updatedComic : c);
                } else {
                  return [updatedComic, ...prev];
                }
              });
            } else {
              setComics(prev => prev.filter(c => c.id !== updatedComic.id));
            }
            api.getSummary(currentYear, currentMonth).then(setSummary);
          }
        } else if (event.type === 'comic_status_changed') {
          const { id, status } = event.data;
          setComics(prev => prev.map(c => c.id === id ? { ...c, status } : c));
          api.getSummary(currentYear, currentMonth).then(setSummary);
        } else if (event.type === 'comic_deleted') {
          const { id } = event.data;
          setComics(prev => prev.filter(c => c.id !== id));
          api.getSummary(currentYear, currentMonth).then(setSummary);
        } else if (event.type === 'sales_updated' || event.type === 'budget_updated' || event.type === 'data_imported' || event.type === 'batch_enriched') {
          loadComicsAndSummary();
        }
      },
      (status) => {
        setSyncStatus(status);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [currentUser, currentYear, currentMonth]);

  useEffect(() => {
    if (currentUser && (activeTab === 'table' || activeTab === 'grid' || activeTab === 'dashboard')) {
      loadComicsAndSummary();
    }
  }, [activeTab]);

  // Adjust right inspector default visibility per tab
  const switchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setIsOverlayInspectorOpen(false);
    if (tab === 'grid') {
      setIsDesktopInspectorOpen(true);
    } else if (tab !== 'table') {
      setIsDesktopInspectorOpen(false);
    } else {
      setIsDesktopInspectorOpen(false);
    }
  };

  const loadPublishers = async () => {
    try {
      const data = await api.getPublishers();
      setPublishers(data);
    } catch (e) {
      console.error(e);
    }
  };

  const loadComicsAndSummary = async () => {
    setIsLoading(true);
    try {
      const [comicsData, summaryData] = await Promise.all([
        api.getComics({ year: currentYear, month: currentMonth }),
        api.getSummary(currentYear, currentMonth)
      ]);
      setComics(comicsData);
      setSummary(summaryData);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusChange = async (id: number, status: ComicStatus) => {
    const prevStatus = comics.find(c => c.id === id)?.status;
    setComics(prev => prev.map(c => c.id === id ? { ...c, status } : c));

    try {
      await api.updateComicStatus(id, status);
      api.getSummary(currentYear, currentMonth).then(setSummary);
    } catch {
      if (prevStatus) {
        setComics(prev => prev.map(c => c.id === id ? { ...c, status: prevStatus } : c));
      }
      alert('Errore aggiornamento stato');
    }
  };

  const handleDeleteComic = async (id: number) => {
    if (!confirm('Eliminare definitivamente questo fumetto?')) return;
    const removedComic = comics.find(c => c.id === id);
    setComics(prev => prev.filter(c => c.id !== id));
    if (selectedComicId === id) {
      setSelectedComicId(null);
      setIsOverlayInspectorOpen(false);
    }

    try {
      await api.deleteComic(id);
      api.getSummary(currentYear, currentMonth).then(setSummary);
    } catch {
      if (removedComic) {
        setComics(prev => [removedComic, ...prev]);
      }
      alert('Errore eliminazione');
    }
  };

  const handleEditComic = (comic: Comic) => {
    setComicToEdit(comic);
    setIsAddEditOpen(true);
  };

  const handleOpenCoverSearch = (comic: Comic) => {
    setComicToEdit(comic);
    setIsAddEditOpen(true);
  };

  const handleSelectComic = (comic: Comic) => {
    setSelectedComicId(comic.id);
    setIsDesktopInspectorOpen(true);
    if (window.innerWidth < 1280) {
      setIsOverlayInspectorOpen(true);
    }
  };

  const handleSellFromInspector = (comic: Comic) => {
    setComicToSell(comic);
    setIsOverlayInspectorOpen(false);
    setIsDesktopInspectorOpen(false);
    setActiveTab('sales');
  };

  const handleQuickAdd = (defaultCategory: string) => {
    const matchedPub = publishers.find(p => p.name.toLowerCase().includes(defaultCategory.toLowerCase()));
    setComicToEdit({
      id: 0,
      title: '',
      year: currentYear,
      month: currentMonth,
      publisher_id: matchedPub?.id,
      purchase_price: 0,
      cover_price: 0,
      status: 'Acquistato',
      channel: defaultCategory.includes('Ordini') ? 'Ordine Online' : (defaultCategory.includes('Eventi') ? 'Fiera / Evento' : 'Fumetteria')
    } as Comic);
    setIsAddEditOpen(true);
  };

  const handleEnrichHVCForMonth = async () => {
    setIsEnrichingHvc(true);
    try {
      const data = await api.batchEnrichHVC(currentYear, currentMonth);
      if (data.success) {
        alert(`Arricchimento HoVistoCose completato!\nAggiornati con successo ${data.enriched} fumetti HVC su ${data.processed} con copertine, prezzi e codici.`);
        loadComicsAndSummary();
      } else {
        alert('Errore durante l\'arricchimento batch');
      }
    } catch (err: any) {
      alert('Errore durante l\'arricchimento: ' + err.message);
    } finally {
      setIsEnrichingHvc(false);
    }
  };

  const handlePrevMonth = () => {
    const idx = MONTHS.indexOf(currentMonth);
    if (idx > 0) {
      setCurrentMonth(MONTHS[idx - 1]);
    } else {
      const yIdx = YEARS.indexOf(currentYear);
      if (yIdx > 0) {
        setCurrentYear(YEARS[yIdx - 1]);
        setCurrentMonth(MONTHS[11]);
      }
    }
  };

  const handleNextMonth = () => {
    const idx = MONTHS.indexOf(currentMonth);
    if (idx < 11) {
      setCurrentMonth(MONTHS[idx + 1]);
    } else {
      const yIdx = YEARS.indexOf(currentYear);
      if (yIdx < YEARS.length - 1) {
        setCurrentYear(YEARS[yIdx + 1]);
        setCurrentMonth(MONTHS[0]);
      }
    }
  };

  const isTryyNexus = currentUser?.username?.toLowerCase() === 'tryy_nexus';

  const inspectedComic =
    comics.find(c => c.id === selectedComicId) ||
    (activeTab === 'grid' && comics.length > 0 ? comics[0] : null);

  const pageHeading: Record<ActiveTab, string> = {
    table: `Contabilità — ${currentMonth} ${currentYear}`,
    grid: `Libreria — ${currentMonth} ${currentYear}`,
    dashboard: `Dashboard — ${currentYear}`,
    sales: 'Vendite & Rimborsi',
    readings: `Diario Letture — ${currentYear}`
  };

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'table', label: 'Contabilità', icon: <Table className="w-4 h-4" strokeWidth={1.75} />, badge: comics.length || undefined },
    { id: 'grid', label: 'Libreria', icon: <LayoutGrid className="w-4 h-4" strokeWidth={1.75} />, badge: summary?.annualCount || undefined },
    { id: 'dashboard', label: 'Dashboard', icon: <BarChart3 className="w-4 h-4" strokeWidth={1.75} /> },
    { id: 'sales', label: 'Vendite', icon: <Tag className="w-4 h-4" strokeWidth={1.75} /> },
    { id: 'readings', label: 'Letture', icon: <BookOpen className="w-4 h-4" strokeWidth={1.75} /> }
  ];

  const userInitials = (currentUser?.display_name || currentUser?.username || 'CC').slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-[#111216] text-[#F3F4F6] flex flex-col md:flex-row font-sans">
      {/* LEFT FIXED SIDEBAR RAIL (Desktop md+) */}
      <aside className="hidden md:flex w-[236px] shrink-0 bg-[#16181E] border-r border-[#252831] flex-col justify-between p-3.5 h-screen sticky top-0">
        <div className="space-y-4">
          {/* Brand */}
          <div className="flex items-center gap-2.5 px-2 pt-1 pb-2">
            <div className="w-7 h-7 rounded-md overflow-hidden border border-[#2F333E] bg-[#111216] shrink-0">
              <img src="/logo.png" alt="Comics Count" className="w-full h-full object-cover" />
            </div>
            <span className="font-bold text-[15px] tracking-tight text-[#F3F4F6]">Comics Count</span>
          </div>

          {/* Month & Year Switcher */}
          <div className="flex items-center justify-between bg-[#1A1D24] border border-[#282B34] rounded-lg px-1.5 py-1">
            <button
              onClick={handlePrevMonth}
              className="w-7 h-7 rounded-md hover:bg-[#22262F] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer"
              title="Mese precedente"
              aria-label="Mese precedente"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              onClick={() => setIsDatePickerOpen(true)}
              className="flex-1 text-center py-1 rounded-md hover:bg-[#22262F] text-[13px] font-semibold text-[#F3F4F6] cursor-pointer truncate"
              title="Scegli mese e anno"
            >
              {currentMonth} <span className="font-mono text-[#F59E0B]">{currentYear}</span>
            </button>
            <button
              onClick={handleNextMonth}
              className="w-7 h-7 rounded-md hover:bg-[#22262F] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer"
              title="Mese successivo"
              aria-label="Mese successivo"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="space-y-1" aria-label="Navigazione principale">
            {navItems.map(item => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => switchTab(item.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13.5px] cursor-pointer border ${
                    isActive
                      ? 'bg-[#22262F] border-[#323642] text-[#F3F4F6] font-semibold'
                      : 'bg-transparent border-transparent text-[#9CA3AF] hover:bg-[#1A1D24] hover:text-[#F3F4F6] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={isActive ? 'text-[#F59E0B]' : 'text-[#6B7280]'}>{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="text-[11px] font-mono text-[#9CA3AF]">{item.badge}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Utility Tools */}
          <div className="border-t border-[#252831] pt-3 space-y-1">
            {isTryyNexus && (
              <button
                onClick={handleEnrichHVCForMonth}
                disabled={isEnrichingHvc}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[#D1D5DB] hover:bg-[#1A1D24] hover:text-[#F59E0B] cursor-pointer disabled:opacity-50"
                title="Cerca copertine e codici mancanti su HoVistoCose"
              >
                {isEnrichingHvc ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F59E0B]" strokeWidth={1.75} />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.75} />
                )}
                <span>Auto-Arricchisci HVC</span>
              </button>
            )}

            <button
              onClick={() => setIsImportExportOpen(true)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[#9CA3AF] hover:bg-[#1A1D24] hover:text-[#F3F4F6] cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} />
              <span>Backup &amp; Import Excel</span>
            </button>

            <button
              onClick={() => setIsMobileModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[#9CA3AF] hover:bg-[#1A1D24] hover:text-[#F3F4F6] cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#4ADE80]" strokeWidth={1.75} />
              <span>App Smartphone</span>
            </button>
          </div>
        </div>

        {/* Sidebar Footer: Live Sync & User */}
        <div className="border-t border-[#252831] pt-3 space-y-2.5">
          <div className="flex items-center gap-2 px-2 text-xs font-medium">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                syncStatus === 'connected'
                  ? 'bg-[#22C55E]'
                  : syncStatus === 'connecting'
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#6B7280]'
              }`}
            />
            <span className={syncStatus === 'connected' ? 'text-[#4ADE80]' : 'text-[#9CA3AF]'}>
              {syncStatus === 'connected'
                ? 'Sync in tempo reale attivo'
                : syncStatus === 'connecting'
                ? 'Connessione sync...'
                : 'Sync offline'}
            </span>
          </div>

          {currentUser ? (
            <div className="flex items-center justify-between gap-2 bg-[#1A1D24] border border-[#282B34] rounded-lg px-2.5 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-md bg-[#22262F] border border-[#323642] text-[#F59E0B] flex items-center justify-center text-[11px] font-bold font-mono shrink-0">
                  {userInitials}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F3F4F6] truncate">{currentUser.username}</div>
                  <div className="text-[11px] text-[#6B7280] font-mono truncate">
                    {summary ? `${summary.annualCount} in anno` : 'Archivio privato'}
                  </div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-1.5 rounded-md text-[#6B7280] hover:text-[#EF4444] hover:bg-[#22262F] cursor-pointer shrink-0"
                title="Esci dall'account"
                aria-label="Esci dall'account"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="w-full py-2 px-3 rounded-lg bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#F3F4F6] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserIcon className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.75} />
              <span>Accedi all'archivio</span>
            </button>
          )}
        </div>
      </aside>

      {/* MOBILE TOP BAR (< md) */}
      <header
        className="md:hidden sticky top-0 z-40 bg-[#16181E] border-b border-[#252831]"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="px-3 flex items-center justify-between h-14">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md overflow-hidden border border-[#2F333E] bg-[#111216] shrink-0">
              <img src="/logo.png" alt="Comics Count" className="w-full h-full object-cover" />
            </div>
            <span className="font-bold text-sm tracking-tight text-[#F3F4F6] truncate">Comics Count</span>
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                syncStatus === 'connected' ? 'bg-[#22C55E]' : syncStatus === 'connecting' ? 'bg-[#F59E0B]' : 'bg-[#6B7280]'
              }`}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setIsImportExportOpen(true)}
              className="p-2 rounded-lg bg-[#1A1D24] border border-[#282B34] text-[#9CA3AF] hover:text-white cursor-pointer"
              aria-label="Backup e Import"
            >
              <Database className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              onClick={() => setIsMobileModalOpen(true)}
              className="p-2 rounded-lg bg-[#1A1D24] border border-[#282B34] text-[#4ADE80] cursor-pointer"
              aria-label="App Smartphone"
            >
              <Smartphone className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              onClick={() => { setComicToEdit(null); setIsAddEditOpen(true); }}
              className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#F97316] text-white font-semibold text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Nuovo</span>
            </button>
            {currentUser ? (
              <button
                onClick={handleLogout}
                className="p-2 rounded-lg bg-[#1A1D24] border border-[#282B34] text-[#9CA3AF] hover:text-[#EF4444] cursor-pointer"
                aria-label="Disconnetti"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
              </button>
            ) : (
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="p-2 rounded-lg bg-[#1A1D24] border border-[#282B34] text-[#F59E0B] cursor-pointer"
                aria-label="Accedi"
              >
                <UserIcon className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Month/Year Row */}
        <div className="px-3 py-2 border-t border-[#252831] flex items-center justify-between gap-2">
          <button
            onClick={handlePrevMonth}
            className="w-11 h-10 rounded-lg bg-[#1A1D24] border border-[#282B34] flex items-center justify-center text-[#D1D5DB] cursor-pointer"
            aria-label="Mese precedente"
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
          </button>

          <button
            onClick={() => setIsDatePickerOpen(true)}
            className="grow min-h-[40px] px-3 rounded-lg bg-[#111216] border border-[#282B34] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.75} />
            <span className="text-sm font-bold text-[#F3F4F6]">
              {currentMonth} <span className="font-mono text-[#F59E0B] ml-1">{currentYear}</span>
            </span>
            <ChevronDown className="w-4 h-4 text-[#9CA3AF]" strokeWidth={1.75} />
          </button>

          <button
            onClick={handleNextMonth}
            className="w-11 h-10 rounded-lg bg-[#1A1D24] border border-[#282B34] flex items-center justify-center text-[#D1D5DB] cursor-pointer"
            aria-label="Mese successivo"
          >
            <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {/* CENTER WORKSPACE */}
      <main
        className="flex-1 min-w-0 px-3 sm:px-6 lg:px-7 py-4 sm:py-6 pb-28 md:pb-12"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6rem)' }}
      >
        {/* Desktop Workspace Header */}
        <div className="hidden md:flex items-center justify-between gap-4 mb-4">
          <h1 className="text-[22px] font-bold tracking-tight text-[#F3F4F6]">
            {pageHeading[activeTab]}
          </h1>

          <div className="flex items-center gap-2.5 shrink-0">
            {(activeTab === 'grid' || activeTab === 'table') && (
              <>
                <div className="inline-flex bg-[#16181E] border border-[#282B34] rounded-lg p-0.5">
                  <button
                    onClick={() => switchTab('grid')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'grid'
                        ? 'bg-[#22262F] text-[#F3F4F6] font-semibold'
                        : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.75} />
                    <span>Scaffale</span>
                  </button>
                  <button
                    onClick={() => switchTab('table')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'table'
                        ? 'bg-[#22262F] text-[#F3F4F6] font-semibold'
                        : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                    }`}
                  >
                    <Table className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.75} />
                    <span>Tabella</span>
                  </button>
                </div>

                {!isDesktopInspectorOpen && (
                  <button
                    onClick={() => {
                      if (!selectedComicId && comics.length > 0) setSelectedComicId(comics[0].id);
                      setIsDesktopInspectorOpen(true);
                      if (window.innerWidth < 1280) setIsOverlayInspectorOpen(true);
                    }}
                    className="hidden xl:inline-flex px-3 py-1.5 rounded-lg bg-[#1A1D24] hover:bg-[#22262F] border border-[#282B34] text-xs font-medium text-[#D1D5DB] items-center gap-1.5 cursor-pointer"
                    title="Mostra pannello scheda albo"
                  >
                    <PanelRight className="w-3.5 h-3.5 text-[#9CA3AF]" strokeWidth={1.75} />
                    <span>Scheda</span>
                  </button>
                )}
              </>
            )}

            <button
              onClick={() => { setComicToEdit(null); setIsAddEditOpen(true); }}
              className="px-3.5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#F97316] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2} />
              <span>Nuovo fumetto</span>
            </button>
          </div>
        </div>

        {/* Budget & Net Balance Horizontal Strip */}
        {(activeTab === 'table' || activeTab === 'grid' || activeTab === 'dashboard') && (
          <KPIBanner summary={summary} onRefresh={loadComicsAndSummary} />
        )}

        {/* Loading Skeleton Placeholder */}
        {isLoading && comics.length === 0 && (activeTab === 'table' || activeTab === 'grid') ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-2 animate-pulse">
                <div className="aspect-2/3 w-full rounded-lg bg-[#1A1D24] border border-[#252831]" />
                <div className="h-3.5 w-3/4 rounded bg-[#1A1D24]" />
                <div className="h-3 w-1/2 rounded bg-[#1A1D24]" />
              </div>
            ))}
          </div>
        ) : (
          <>
            {activeTab === 'table' && (
              <AccountingTable
                comics={comics}
                publishers={publishers}
                selectedComicId={selectedComicId}
                onSelectComic={handleSelectComic}
                onEdit={handleEditComic}
                onDelete={handleDeleteComic}
                onStatusChange={handleStatusChange}
                onOpenCoverSearch={handleOpenCoverSearch}
                onQuickAdd={handleQuickAdd}
                monthlySpent={summary?.monthlySpent || 0}
                year={currentYear}
                month={currentMonth}
              />
            )}

            {activeTab === 'grid' && (
              <ComicsGrid
                comics={comics}
                publishers={publishers}
                selectedComicId={inspectedComic?.id || null}
                onSelectComic={handleSelectComic}
                onEdit={handleEditComic}
                onDelete={handleDeleteComic}
                onStatusChange={handleStatusChange}
                onOpenCoverSearch={handleOpenCoverSearch}
                onAddNew={() => { setComicToEdit(null); setIsAddEditOpen(true); }}
              />
            )}

            {activeTab === 'dashboard' && (
              <DashboardView
                year={currentYear}
                month={currentMonth}
                summary={summary}
                onRefresh={loadComicsAndSummary}
              />
            )}

            {activeTab === 'sales' && (
              <SalesView
                currentYear={currentYear}
                currentMonth={currentMonth}
                onStatusChange={handleStatusChange}
                onComicsRefresh={loadComicsAndSummary}
                preselectedComic={comicToSell}
                onClearPreselectedComic={() => setComicToSell(null)}
              />
            )}

            {activeTab === 'readings' && (
              <ReadingsView
                currentYear={currentYear}
                currentMonth={currentMonth}
                onStatusChange={handleStatusChange}
                onComicsRefresh={loadComicsAndSummary}
              />
            )}
          </>
        )}
      </main>

      {/* RIGHT CONTEXTUAL INSPECTOR DRAWER */}
      {(activeTab === 'grid' || activeTab === 'table') && (
        <ComicInspectorDrawer
          comic={inspectedComic}
          isDesktopOpen={isDesktopInspectorOpen}
          isOverlayOpen={isOverlayInspectorOpen}
          onClose={() => {
            setIsDesktopInspectorOpen(false);
            setIsOverlayInspectorOpen(false);
          }}
          onEdit={handleEditComic}
          onDelete={handleDeleteComic}
          onStatusChange={handleStatusChange}
          onOpenCoverSearch={handleOpenCoverSearch}
          onSellComic={handleSellFromInspector}
        />
      )}

      {/* MOBILE FIXED BOTTOM NAVIGATION (< md) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#16181E] border-t border-[#252831] flex items-center justify-around py-1.5 px-2"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.4rem)' }}
        aria-label="Navigazione mobile"
      >
        <button
          onClick={() => switchTab('table')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-lg text-[10px] font-medium cursor-pointer ${
            activeTab === 'table' ? 'text-[#F3F4F6] font-semibold' : 'text-[#9CA3AF]'
          }`}
        >
          <Table className={`w-4 h-4 ${activeTab === 'table' ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'}`} strokeWidth={1.75} />
          <span>Tabella</span>
        </button>

        <button
          onClick={() => switchTab('grid')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-lg text-[10px] font-medium cursor-pointer ${
            activeTab === 'grid' ? 'text-[#F3F4F6] font-semibold' : 'text-[#9CA3AF]'
          }`}
        >
          <LayoutGrid className={`w-4 h-4 ${activeTab === 'grid' ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'}`} strokeWidth={1.75} />
          <span>Libreria</span>
        </button>

        <button
          onClick={() => { setComicToEdit(null); setIsAddEditOpen(true); }}
          className="w-11 h-11 -mt-4 rounded-full bg-[#EA580C] hover:bg-[#F97316] flex items-center justify-center text-white ring-4 ring-[#111216] cursor-pointer"
          aria-label="Nuovo fumetto"
        >
          <Plus className="w-5 h-5" strokeWidth={2.2} />
        </button>

        <button
          onClick={() => switchTab('sales')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-lg text-[10px] font-medium cursor-pointer ${
            activeTab === 'sales' ? 'text-[#4ADE80] font-semibold' : 'text-[#9CA3AF]'
          }`}
        >
          <Tag className={`w-4 h-4 ${activeTab === 'sales' ? 'text-[#4ADE80]' : 'text-[#9CA3AF]'}`} strokeWidth={1.75} />
          <span>Vendite</span>
        </button>

        <button
          onClick={() => switchTab('readings')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-lg text-[10px] font-medium cursor-pointer ${
            activeTab === 'readings' ? 'text-[#F3F4F6] font-semibold' : 'text-[#9CA3AF]'
          }`}
        >
          <BookOpen className={`w-4 h-4 ${activeTab === 'readings' ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'}`} strokeWidth={1.75} />
          <span>Letture</span>
        </button>
      </nav>

      {/* MODALS */}
      <AddEditComicModal
        isOpen={isAddEditOpen}
        onClose={() => setIsAddEditOpen(false)}
        onSaved={loadComicsAndSummary}
        comicToEdit={comicToEdit}
        publishers={publishers}
        currentYear={currentYear}
        currentMonth={currentMonth}
      />

      <ImportExportModal
        isOpen={isImportExportOpen}
        onClose={() => setIsImportExportOpen(false)}
        onImportComplete={() => {
          loadPublishers();
          loadComicsAndSummary();
        }}
      />

      <MobileAppModal
        isOpen={isMobileModalOpen}
        onClose={() => setIsMobileModalOpen(false)}
      />

      <MonthYearPickerModal
        isOpen={isDatePickerOpen}
        onClose={() => setIsDatePickerOpen(false)}
        currentYear={currentYear}
        currentMonth={currentMonth}
        onSelect={(y, m) => {
          setCurrentYear(y);
          setCurrentMonth(m);
        }}
        months={MONTHS}
        years={YEARS}
      />

      {(!currentUser && !isAuthChecking && !isAuthModalDismissed || isAuthModalOpen) && (
        <AuthModal
          onSuccess={(user) => {
            setCurrentUser(user);
            setIsAuthModalOpen(false);
            setIsAuthModalDismissed(false);
          }}
          onClose={() => {
            setIsAuthModalOpen(false);
            setIsAuthModalDismissed(true);
          }}
        />
      )}
    </div>
  );
}

export default App;
