import React, { useState, useEffect, useRef } from 'react';
import { Comic, Publisher, ComicStatus, PurchaseChannel, MetadataSearchResult } from '../types';
import {
  X,
  Search,
  Loader2,
  Upload,
  ExternalLink,
  Check,
  Barcode,
  Sparkles,
  BookOpen,
  AlertCircle
} from 'lucide-react';
import { api } from '../api';
import { getComicCoverUrl, handleCoverError } from '../utils/coverHelper';

interface AddEditComicModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  comicToEdit?: Comic | null;
  publishers: Publisher[];
  currentYear: string;
  currentMonth: string;
}

const MONTHS = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
];

const YEARS = ['2023', '2024', '2025', '2026', '2027'];

function resolvePublisherId(
  publishers: Publisher[],
  rawPublisher?: string | null,
  comicTitle?: string | null
): number | '' {
  if (!publishers || publishers.length === 0) return '';

  const findByName = (name: string) =>
    publishers.find(p => p.name.trim().toLowerCase() === name.toLowerCase());

  const pubRaw = (rawPublisher || '').trim();
  const titleRaw = (comicTitle || '').trim();

  // 1. Explicit match su editore / etichetta (priorità DC / Marvel / Manga prima di Panini generico)
  if (pubRaw && !/panini\s*\/\s*dc\s*\/\s*marvel/i.test(pubRaw)) {
    if (/\bmirage\b/i.test(pubRaw)) {
      const mirage = findByName('mirage comics');
      if (mirage) return mirage.id;
    }
    if (/edizioni\s*bd/i.test(pubRaw)) {
      const bd = findByName('edizioni bd');
      if (bd) return bd.id;
    }
    if (/\bbao\b/i.test(pubRaw)) {
      const bao = findByName('bao publishing');
      if (bao) return bao.id;
    }
    if (/star\s*comics/i.test(pubRaw)) {
      const star = findByName('star comics');
      if (star) return star.id;
    }
    if (/j-?pop/i.test(pubRaw)) {
      const jpop = findByName('j-pop');
      if (jpop) return jpop.id;
    }
    if (/saldapress/i.test(pubRaw)) {
      const salda = findByName('saldapress');
      if (salda) return salda.id;
    }
    if (/bonelli/i.test(pubRaw)) {
      const bonelli = findByName('sergio bonelli');
      if (bonelli) return bonelli.id;
    }
    if (/\bdc\b|dc\s*comics|rw[\s-]*lion|vertigo|black\s*label/i.test(pubRaw)) {
      const dc = findByName('dc');
      if (dc) return dc.id;
    }
    if (/\bmarvel\b/i.test(pubRaw)) {
      const marvel = findByName('marvel');
      if (marvel) return marvel.id;
    }
    if (/planet\s*manga|\bmanga\b|mangadex/i.test(pubRaw)) {
      const manga = findByName('manga');
      if (manga) return manga.id;
    }

    const pubLower = pubRaw.toLowerCase();
    const sorted = [...publishers]
      .filter(p => p.name.trim().toLowerCase() !== 'altro')
      .sort((a, b) => b.name.length - a.name.length);

    for (const p of sorted) {
      const pNameLower = p.name.trim().toLowerCase();
      if (pubLower.includes(pNameLower) || (pubLower.length >= 2 && pNameLower.includes(pubLower))) {
        return p.id;
      }
    }
  }

  // 2. Fallback euristico sul titolo (utile mentre l'utente digita o quando il fornitore è generico)
  if (titleRaw) {
    if (
      /\b(batman|superman|wonder\s*woman|aquaman|green\s*lantern|lanterna\s*verde|justice\s*league|nightwing|robin|joker|harley\s*quinn|catwoman|batgirl|teen\s*titans|green\s*arrow|freccia\s*verde|shazam|swamp\s*thing|sandman|watchmen|martian\s*manhunter|supergirl|flash|gotham|detective\s*comics|action\s*comics|absolute\s+(batman|superman|wonder\s*woman|flash|green\s*lantern|martian))\b/i.test(
        titleRaw
      )
    ) {
      const dc = findByName('dc');
      if (dc) return dc.id;
    }
    if (
      /\b(spider-?man|x-?men|avengers|iron\s*man|daredevil|deadpool|wolverine|venom|thor|hulk|captain\s*america|fantastic\s*four|fantastici\s*4|black\s*panther|doctor\s*strange|punisher|moon\s*knight|carnage|miles\s*morales|silver\s*surfer|guardiani\s*della\s*galassia|guardians\s*of\s*the\s*galaxy)\b/i.test(
        titleRaw
      )
    ) {
      const marvel = findByName('marvel');
      if (marvel) return marvel.id;
    }
    if (
      /\b(jujutsu|chainsaw\s*man|berserk|one\s*piece|gachiakuta|shangri|inazuma|dragon\s*ball|naruto|bleach|saint\s*seiya|wistoria|sakamoto|dandadan|kagurabachi|blue\s*lock|my\s*hero\s*academia|demon\s*slayer|attack\s*on\s*titan|tokyo\s*ghoul|vinland\s*saga|vagabond|monster|slam\s*dunk|hunter\s*x\s*hunter|jojo|fullmetal|frieren|solo\s*leveling)\b/i.test(
        titleRaw
      )
    ) {
      const manga = findByName('manga');
      if (manga) return manga.id;
    }
  }

  return '';
}

export const AddEditComicModal: React.FC<AddEditComicModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  comicToEdit,
  publishers,
  currentYear,
  currentMonth
}) => {
  const [title, setTitle] = useState('');
  const [series, setSeries] = useState('');
  const [issueNumber, setIssueNumber] = useState('');
  const [variantInfo, setVariantInfo] = useState('');
  const [publisherId, setPublisherId] = useState<number | ''>('');
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonth);
  const [releaseDate, setReleaseDate] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [coverPrice, setCoverPrice] = useState('0');
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [isbn, setIsbn] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [localCoverPath, setLocalCoverPath] = useState('');
  const [status, setStatus] = useState<ComicStatus>('Acquistato');
  const [channel, setChannel] = useState<PurchaseChannel>('Fumetteria');
  const [notes, setNotes] = useState('');

  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<MetadataSearchResult[]>([]);
  const [selectedSourceTab, setSelectedSourceTab] = useState<string>('Tutti');
  const [hvcStatus, setHvcStatus] = useState<string>('empty');
  const [selectedResultTitle, setSelectedResultTitle] = useState<string>('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isInitialMount = useRef(true);
  const autoSaveTimerRef = useRef<any>(null);
  const userPickedPublisherRef = useRef(false);

  useEffect(() => {
    isInitialMount.current = true;
    setAutoSaveStatus('idle');
    if (comicToEdit) {
      userPickedPublisherRef.current = true;
      setTitle(comicToEdit.title || '');
      setSeries(comicToEdit.series || '');
      setIssueNumber(comicToEdit.issue_number || '');
      setVariantInfo(comicToEdit.variant_info || '');
      setPublisherId(comicToEdit.publisher_id || '');
      setYear(comicToEdit.year || currentYear);
      setMonth(comicToEdit.month || currentMonth);
      setReleaseDate(comicToEdit.release_date || '');
      setPurchaseDate(comicToEdit.purchase_date || '');
      setCoverPrice(comicToEdit.cover_price?.toString() || '0');
      setPurchasePrice(comicToEdit.purchase_price?.toString() || '0');
      setIsbn(comicToEdit.isbn || comicToEdit.ean || '');
      setCoverUrl(comicToEdit.cover_url || '');
      setLocalCoverPath(comicToEdit.local_cover_path || '');
      setStatus(comicToEdit.status || 'Acquistato');
      setChannel(comicToEdit.channel || 'Fumetteria');
      setNotes(comicToEdit.notes || '');
    } else {
      userPickedPublisherRef.current = false;
      setTitle('');
      setSeries('');
      setIssueNumber('');
      setVariantInfo('');
      setPublisherId('');
      setYear(currentYear);
      setMonth(currentMonth);
      setReleaseDate('');
      setPurchaseDate('');
      setCoverPrice('0');
      setPurchasePrice('0');
      setIsbn('');
      setCoverUrl('');
      setLocalCoverPath('');
      setStatus('Acquistato');
      setChannel('Fumetteria');
      setNotes('');
    }
    setSearchResults([]);
    setSelectedSourceTab('Tutti');
    setHvcStatus('empty');
    setSelectedResultTitle('');
    setSearchError(null);

    const t = setTimeout(() => {
      isInitialMount.current = false;
    }, 200);
    return () => clearTimeout(t);
  }, [comicToEdit, isOpen, currentYear, currentMonth, publishers]);

  useEffect(() => {
    if (!isOpen || !comicToEdit || !comicToEdit.id || comicToEdit.id <= 0) return;
    if (isInitialMount.current) return;
    if (!title.trim()) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    setAutoSaveStatus('saving');

    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        const sanitizedCoverPrice = parseFloat(String(coverPrice).replace(',', '.')) || 0;
        const sanitizedPurchasePrice = parseFloat(String(purchasePrice).replace(',', '.')) || 0;

        const payload: Partial<Comic> = {
          title: title.trim(),
          series: series.trim() || undefined,
          issue_number: issueNumber.trim() || undefined,
          variant_info: variantInfo.trim() || undefined,
          publisher_id: publisherId ? Number(publisherId) : undefined,
          year,
          month,
          release_date: releaseDate || undefined,
          purchase_date: purchaseDate || undefined,
          cover_price: sanitizedCoverPrice,
          purchase_price: sanitizedPurchasePrice,
          isbn: isbn.trim() || undefined,
          ean: isbn.trim() || undefined,
          cover_url: coverUrl.trim() || undefined,
          local_cover_path: localCoverPath || undefined,
          status,
          channel,
          notes: notes.trim() || undefined
        };

        await api.updateComic(comicToEdit.id, payload);
        setAutoSaveStatus('saved');
        onSaved();
      } catch (err) {
        console.error('Auto-save error:', err);
        setAutoSaveStatus('error');
      }
    }, 800);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [
    title, series, issueNumber, variantInfo, publisherId,
    year, month, releaseDate, purchaseDate, coverPrice, purchasePrice,
    isbn, coverUrl, localCoverPath, status, channel, notes,
    comicToEdit, isOpen
  ]);

  if (!isOpen) return null;

  const handleSearchMetadata = async () => {
    if (!title.trim()) {
      setSearchError('Inserisci un titolo prima di avviare la ricerca');
      return;
    }
    setIsSearching(true);
    setSearchError(null);
    setSelectedSourceTab('Tutti');
    try {
      const pubName = publishers.find(p => p.id === Number(publisherId))?.name || '';
      const { results, hvcStatus: nextHvcStatus } = await api.searchMetadataWithMeta(
        title.trim(),
        issueNumber.trim(),
        pubName
      );
      setHvcStatus(nextHvcStatus);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError('Nessun risultato trovato su HoVistoCose, siti editori o database. Puoi incollare un URL o caricare un file manualmente.');
      }
    } catch (e: any) {
      setSearchError(e.message || 'Errore nella ricerca');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectResult = (res: MetadataSearchResult) => {
    setSelectedResultTitle(res.title || '');
    const isNewComic = !comicToEdit || !comicToEdit.id || comicToEdit.id <= 0;
    if (res.title && (isNewComic || !title.trim())) {
      setTitle(res.title);
    }
    if (res.coverUrl) {
      setCoverUrl(res.coverUrl);
      setLocalCoverPath('');
    }
    if (res.isbn) {
      setIsbn(res.isbn);
    }
    if (res.price !== undefined && res.price !== null) {
      setPurchasePrice(String(res.price));
    } else if (res.coverPrice !== undefined && res.coverPrice !== null) {
      setPurchasePrice(String(res.coverPrice));
    }

    if (res.coverPrice !== undefined && res.coverPrice !== null) {
      setCoverPrice(String(res.coverPrice));
    } else if (res.price !== undefined && res.price !== null) {
      setCoverPrice(String(res.price));
    }

    const matchedId = resolvePublisherId(publishers, res.publisher, res.title || title);
    if (matchedId) {
      setPublisherId(matchedId);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadCover(file);
      setLocalCoverPath(res.localPath);
      setCoverUrl(res.dataUrl || res.localPath);
    } catch {
      alert('Errore nel caricamento del file');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert('Il titolo è obbligatorio');
      return;
    }

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    setIsSaving(true);
    try {
      const sanitizedCoverPrice = parseFloat(String(coverPrice).replace(',', '.')) || 0;
      const sanitizedPurchasePrice = parseFloat(String(purchasePrice).replace(',', '.')) || 0;

      const payload: Partial<Comic> = {
        title: title.trim(),
        series: series.trim() || undefined,
        issue_number: issueNumber.trim() || undefined,
        variant_info: variantInfo.trim() || undefined,
        publisher_id: publisherId ? Number(publisherId) : undefined,
        year,
        month,
        release_date: releaseDate || undefined,
        purchase_date: purchaseDate || undefined,
        cover_price: sanitizedCoverPrice,
        purchase_price: sanitizedPurchasePrice,
        isbn: isbn.trim() || undefined,
        ean: isbn.trim() || undefined,
        cover_url: coverUrl.trim() || undefined,
        local_cover_path: localCoverPath || undefined,
        status,
        channel,
        notes: notes.trim() || undefined
      };

      if (comicToEdit && comicToEdit.id && comicToEdit.id > 0) {
        await api.updateComic(comicToEdit.id, payload);
      } else {
        await api.createComic(payload);
      }
      onSaved();
      onClose();
    } catch (err: any) {
      alert(err.message || 'Errore durante il salvataggio');
    } finally {
      setIsSaving(false);
    }
  };

  const googleImagesUrl = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${title} ${issueNumber} comic cover`)}`;
  const hvcSearchUrl = `https://www.hovistocose.it/search/?q=${encodeURIComponent(`${title} ${issueNumber}`.trim() || 'fumetti')}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto">
      <div className="bg-[#16181E] border border-[#2F333E] rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-5 bg-[#1A1D24] border-b border-[#252831] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EA580C]/15 border border-[#EA580C]/35 text-[#F97316] flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" strokeWidth={1.75} />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-base font-bold text-[#F3F4F6]">
                  {comicToEdit && comicToEdit.id > 0 ? 'Modifica Scheda Fumetto' : 'Nuovo Fumetto'}
                </h2>
                {comicToEdit && comicToEdit.id > 0 && (
                  <div className="text-[11px]">
                    {autoSaveStatus === 'saving' && (
                      <span className="inline-flex items-center gap-1 text-[#FBBF24] bg-[#F59E0B]/10 px-2 py-0.5 rounded border border-[#F59E0B]/25">
                        <Loader2 className="w-3 h-3 animate-spin" /> Salvataggio...
                      </span>
                    )}
                    {autoSaveStatus === 'saved' && (
                      <span className="inline-flex items-center gap-1 text-[#4ADE80] bg-[#16A34A]/15 px-2 py-0.5 rounded border border-[#16A34A]/30">
                        <Check className="w-3 h-3" /> Salvato
                      </span>
                    )}
                    {autoSaveStatus === 'error' && (
                      <span className="inline-flex items-center gap-1 text-[#EF4444] bg-[#EF4444]/10 px-2 py-0.5 rounded border border-[#EF4444]/25">
                        <AlertCircle className="w-3 h-3" /> Errore salvataggio
                      </span>
                    )}
                  </div>
                )}
              </div>
              <p className="text-xs text-[#9CA3AF]">
                {comicToEdit && comicToEdit.id > 0
                  ? 'Le modifiche vengono salvate automaticamente in tempo reale'
                  : 'Ricerca automatica su HoVistoCose, Panini, J-Pop, Star Comics, Mirage, Saldapress, Bonelli & Database'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#22262F] cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSave} className="p-5 sm:p-6 overflow-y-auto grow space-y-5">
          {/* Section 1 */}
          <div className="bg-[#111216] border border-[#252831] rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F59E0B] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Dati principali e ricerca metadati</span>
              </span>
              <div className="flex items-center gap-3">
                <a
                  href={hvcSearchUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-[#F59E0B] hover:text-[#FBBF24] inline-flex items-center gap-1 font-medium"
                >
                  <span>HoVistoCose</span>
                  <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                </a>
                <a
                  href={googleImagesUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-[#9CA3AF] hover:text-[#F3F4F6] inline-flex items-center gap-1"
                >
                  <span>Google Immagini</span>
                  <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">
                  Titolo / Testata *
                </label>
                <input
                  type="text"
                  required
                  placeholder="es. Absolute Batman, Spider-Man Masterseries..."
                  value={title}
                  onChange={e => {
                    const nextTitle = e.target.value;
                    setTitle(nextTitle);
                    if (!comicToEdit && !userPickedPublisherRef.current) {
                      const inferredId = resolvePublisherId(publishers, null, nextTitle);
                      if (inferredId) {
                        setPublisherId(inferredId);
                      }
                    }
                  }}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm focus:border-[#F59E0B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">
                  Numero / Volume (#)
                </label>
                <input
                  type="text"
                  placeholder="es. 15, Vol. 1..."
                  value={issueNumber}
                  onChange={e => setIssueNumber(e.target.value)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm font-mono focus:border-[#F59E0B] focus:outline-hidden"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">
                  Variante / Edizione Speciale
                </label>
                <input
                  type="text"
                  placeholder="es. CVR A Nick Dragotta, Foil, Blank Cover..."
                  value={variantInfo}
                  onChange={e => setVariantInfo(e.target.value)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm focus:border-[#F59E0B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">
                  Casa Editrice / Categoria *
                </label>
                <select
                  required
                  value={publisherId}
                  onChange={e => {
                    userPickedPublisherRef.current = true;
                    setPublisherId(e.target.value ? Number(e.target.value) : '');
                  }}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm focus:border-[#F59E0B] focus:outline-hidden"
                >
                  <option value="">Seleziona Editore</option>
                  {publishers.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={handleSearchMetadata}
                disabled={isSearching || !title.trim()}
                className="w-full py-2.5 px-4 rounded-lg bg-[#22262F] hover:bg-[#2B303B] border border-[#F59E0B]/40 text-[#FBBF24] font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Ricerca su HoVistoCose, Panini, J-Pop, Star Comics, Mirage e Database...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" strokeWidth={1.75} />
                    <span>Cerca su HoVistoCose, Siti Editori (Panini, J-Pop, Star, Mirage...) &amp; Database</span>
                  </>
                )}
              </button>

              {searchError && (
                <p className="text-xs text-[#FBBF24] mt-2 bg-[#F59E0B]/10 border border-[#F59E0B]/25 p-2.5 rounded-lg">
                  {searchError}
                </p>
              )}

              {searchResults.length > 0 && (() => {
                const sourceCounts = searchResults.reduce<Record<string, number>>((acc, r) => {
                  const s = r.source || 'Altro';
                  acc[s] = (acc[s] || 0) + 1;
                  return acc;
                }, {});
                const orderedSources = Object.entries(sourceCounts).sort(([a], [b]) => {
                  if (a === 'HoVistoCose') return -1;
                  if (b === 'HoVistoCose') return 1;
                  return 0;
                });
                const visibleResults =
                  selectedSourceTab === 'Tutti'
                    ? searchResults
                    : searchResults.filter(r => r.source === selectedSourceTab);

                return (
                  <div className="mt-3 bg-[#16181E] p-3.5 rounded-xl border border-[#282B34] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#D1D5DB]">
                      <span>Risultati trovati ({visibleResults.length})</span>
                      {comicToEdit && comicToEdit.id > 0 && selectedResultTitle && selectedResultTitle.trim() !== title.trim() && (
                        <button
                          type="button"
                          onClick={() => setTitle(selectedResultTitle)}
                          className="text-[11px] font-medium text-[#F59E0B] hover:underline cursor-pointer truncate max-w-xs"
                        >
                          Applica anche titolo: &ldquo;{selectedResultTitle}&rdquo;
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedSourceTab('Tutti')}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                          selectedSourceTab === 'Tutti'
                            ? 'bg-[#22262F] text-[#F3F4F6] border-[#F59E0B]'
                            : 'bg-[#111216] text-[#9CA3AF] border-[#252831] hover:text-[#F3F4F6]'
                        }`}
                      >
                        Tutti <span className="font-mono text-[#F59E0B]">({searchResults.length})</span>
                      </button>
                      {!sourceCounts['HoVistoCose'] && (
                        <a
                          href={hvcSearchUrl}
                          target="_blank"
                          rel="noreferrer"
                          title={hvcStatus === 'blocked'
                            ? 'HoVistoCose blocca temporaneamente l\'IP del server cloud (403). Clicca per aprire la ricerca diretta dal tuo browser.'
                            : 'Nessun risultato su HoVistoCose per questa ricerca. Clicca per verificare sul sito.'}
                          className="px-2 py-1 rounded-md text-[11px] font-medium border bg-[#111216] text-[#F59E0B] border-[#F59E0B]/35 hover:bg-[#22262F] inline-flex items-center gap-1"
                        >
                          <span>
                            {hvcStatus === 'blocked'
                              ? 'HoVistoCose (IP cloud bloccato · Apri)'
                              : 'HoVistoCose (0)'}
                          </span>
                          <ExternalLink className="w-2.5 h-2.5" strokeWidth={1.75} />
                        </a>
                      )}
                      {orderedSources.map(([src, count]) => (
                        <button
                          key={src}
                          type="button"
                          onClick={() => setSelectedSourceTab(src)}
                          className={`px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                            selectedSourceTab === src
                              ? 'bg-[#22262F] text-[#F3F4F6] border-[#F59E0B]'
                              : 'bg-[#111216] text-[#9CA3AF] border-[#252831] hover:text-[#F3F4F6]'
                          }`}
                        >
                          {src} <span className="font-mono text-[#9CA3AF]">({count})</span>
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-88 overflow-y-auto pr-1">
                      {visibleResults.map((res, i) => {
                        const isSelected = Boolean(
                          (res.coverUrl && coverUrl === res.coverUrl) ||
                          (selectedResultTitle && res.title === selectedResultTitle && coverUrl === (res.coverUrl || ''))
                        );
                        const rawThumb = res.thumbnailUrl || res.coverUrl || undefined;
                        const thumb = rawThumb ? getComicCoverUrl({ cover_url: rawThumb }) : null;

                        return (
                          <div
                            key={`${res.source}-${i}`}
                            onClick={() => handleSelectResult(res)}
                            className={`relative border rounded-lg p-2 cursor-pointer flex flex-col justify-between ${
                              isSelected
                                ? 'bg-[#22262F] border-[#F59E0B] ring-1 ring-[#F59E0B]'
                                : 'bg-[#111216] border-[#252831] hover:border-[#3F4452]'
                            }`}
                          >
                            <div className="aspect-2/3 w-full bg-[#1A1D24] rounded overflow-hidden mb-2 relative">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={res.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    handleCoverError(e, { cover_url: rawThumb }, () => {
                                      (e.currentTarget as HTMLElement).style.display = 'none';
                                    });
                                  }}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[#6B7280] text-[10px]">
                                  No Immagine
                                </div>
                              )}
                              {isSelected && (
                                <div className="absolute top-1.5 right-1.5 bg-[#F59E0B] rounded-full p-1 text-[#111216]">
                                  <Check className="w-3 h-3" strokeWidth={2.5} />
                                </div>
                              )}
                            </div>
                            <div>
                              <div className="text-[11px] font-semibold text-[#F3F4F6] truncate" title={res.title}>
                                {res.title}
                              </div>
                              <div className="text-[10px] text-[#9CA3AF] flex justify-between items-center mt-1 gap-1">
                                <span className="truncate">{res.source}</span>
                                {(res.price || res.coverPrice) && (
                                  <span className="font-mono text-[#4ADE80] font-semibold shrink-0">
                                    €{Number(res.price || res.coverPrice).toFixed(2)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Section 2 */}
          <div className="bg-[#111216] border border-[#252831] rounded-xl p-4 space-y-4">
            <span className="text-xs font-bold text-[#4ADE80] block">
              Tempistica e contabilità economica
            </span>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">Anno *</label>
                <select
                  value={year}
                  onChange={e => setYear(e.target.value)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm focus:border-[#F59E0B] focus:outline-hidden"
                >
                  {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">Mese *</label>
                <select
                  value={month}
                  onChange={e => setMonth(e.target.value)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm focus:border-[#F59E0B] focus:outline-hidden"
                >
                  {MONTHS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">Prezzo Pagato (€) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={purchasePrice}
                  onChange={e => setPurchasePrice(e.target.value)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm font-mono font-bold focus:border-[#F59E0B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">Prezzo Copertina (€)</label>
                <input
                  type="number"
                  step="0.01"
                  value={coverPrice}
                  onChange={e => setCoverPrice(e.target.value)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm font-mono focus:border-[#F59E0B] focus:outline-hidden"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">Stato</label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as ComicStatus)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm focus:border-[#F59E0B] focus:outline-hidden"
                >
                  <option value="In uscita">In uscita</option>
                  <option value="Preordinato">Preordinato</option>
                  <option value="Acquistato">Acquistato</option>
                  <option value="Da leggere">Da leggere</option>
                  <option value="In lettura">In lettura</option>
                  <option value="Letto">Letto</option>
                  <option value="Venduto">Venduto</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">Canale Acquisto</label>
                <select
                  value={channel}
                  onChange={e => setChannel(e.target.value as PurchaseChannel)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm focus:border-[#F59E0B] focus:outline-hidden"
                >
                  <option value="Fumetteria">Fumetteria</option>
                  <option value="Edicola">Edicola</option>
                  <option value="HVC / Preordine">HVC / Preordine</option>
                  <option value="Vinted / Usato">Vinted / Usato</option>
                  <option value="Ordine Online">Ordine Online</option>
                  <option value="Fiera / Evento">Fiera / Evento</option>
                  <option value="Altro">Altro</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">Data Uscita / Acquisto</label>
                <input
                  type="date"
                  value={releaseDate}
                  onChange={e => setReleaseDate(e.target.value)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm focus:border-[#F59E0B] focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Section 3 */}
          <div className="bg-[#111216] border border-[#252831] rounded-xl p-4 space-y-4">
            <span className="text-xs font-bold text-[#D1D5DB] block">
              Codice a barre, copertina e note
            </span>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">
                  Codice a Barre (ISBN / EAN / UPC)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="es. 9788828795551"
                    value={isbn}
                    onChange={e => setIsbn(e.target.value)}
                    className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg pl-8 pr-3 py-2 text-[#F3F4F6] text-sm font-mono focus:border-[#F59E0B] focus:outline-hidden"
                  />
                  <Barcode className="w-4 h-4 text-[#6B7280] absolute left-2.5 top-2.5" strokeWidth={1.75} />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">
                  URL Copertina / Carica File
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="https://..."
                    value={coverUrl}
                    onChange={e => setCoverUrl(e.target.value)}
                    className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm focus:border-[#F59E0B] focus:outline-hidden"
                  />
                  <label className="px-3 py-2 bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#F3F4F6] rounded-lg cursor-pointer inline-flex items-center gap-1.5 text-xs font-medium shrink-0">
                    <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Upload</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>
            </div>

            {(coverUrl || localCoverPath) && (() => {
              const previewSrc = getComicCoverUrl({ local_cover_path: localCoverPath, cover_url: coverUrl }) || '';
              return (
                <div className="flex items-center gap-4 p-3 bg-[#16181E] border border-[#282B34] rounded-lg">
                  <div className="w-12 h-18 bg-[#111216] rounded border border-[#2F333E] overflow-hidden shrink-0">
                    {previewSrc && (
                      <img
                        key={previewSrc}
                        src={previewSrc}
                        alt="Anteprima copertina"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                      />
                    )}
                  </div>
                  <div className="text-xs space-y-1 min-w-0">
                    <div className="font-semibold text-[#F3F4F6]">Anteprima copertina</div>
                    <div className="text-[#9CA3AF] text-[11px] truncate max-w-md">{coverUrl || localCoverPath}</div>
                    <button
                      type="button"
                      onClick={() => { setCoverUrl(''); setLocalCoverPath(''); }}
                      className="text-[11px] text-[#EF4444] hover:underline font-medium cursor-pointer"
                    >
                      Rimuovi copertina
                    </button>
                  </div>
                </div>
              );
            })()}

            <div>
              <label className="block text-xs font-semibold text-[#D1D5DB] mb-1">Note / Edizione</label>
              <textarea
                rows={2}
                placeholder="es. Firmato al Comicon, tiratura limitata, condizioni perfette..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-sm focus:border-[#F59E0B] focus:outline-hidden"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#252831]">
            <div className="text-xs text-[#9CA3AF]">
              {comicToEdit && comicToEdit.id > 0 && autoSaveStatus === 'saved' && (
                <span className="text-[#4ADE80] inline-flex items-center gap-1 font-medium">
                  <Check className="w-3.5 h-3.5" /> Modifiche salvate
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-[#9CA3AF] hover:text-white rounded-lg hover:bg-[#22262F] cursor-pointer"
              >
                {comicToEdit ? 'Chiudi' : 'Annulla'}
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#F97316] text-white font-semibold text-xs inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{comicToEdit ? 'Salva e Chiudi' : 'Salva Fumetto'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
