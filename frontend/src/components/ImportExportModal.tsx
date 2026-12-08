import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  X,
  RefreshCw,
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Database,
  Cloud,
  FileJson
} from 'lucide-react';

interface ImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: () => void;
}

export const ImportExportModal: React.FC<ImportExportModalProps> = ({
  isOpen,
  onClose,
  onImportComplete
}) => {
  const [oneDriveStatus, setOneDriveStatus] = useState<{
    found: boolean;
    path: string | null;
    size?: number;
    lastModified?: string;
  } | null>(null);

  const [cloudSyncStatus, setCloudSyncStatus] = useState<any | null>(null);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [importResult, setImportResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      checkOneDrive();
      checkCloudSync();
      setImportResult(null);
      setError(null);
    }
  }, [isOpen]);

  const checkOneDrive = async () => {
    try {
      const status = await api.checkOneDriveStatus();
      setOneDriveStatus(status);
    } catch (e: any) {
      console.error(e);
    }
  };

  const checkCloudSync = async () => {
    try {
      const status = await api.getCloudSyncStatus();
      setCloudSyncStatus(status);
    } catch (e: any) {
      console.error(e);
    }
  };

  const handleTriggerCloudSync = async () => {
    setIsSyncingCloud(true);
    setError(null);
    try {
      const res = await api.triggerCloudSyncNow();
      setCloudSyncStatus(res);
    } catch (e: any) {
      setError(e.message || 'Errore durante il salvataggio nel Cloud');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  if (!isOpen) return null;

  const handleImportOneDrive = async () => {
    setIsLoading(true);
    setError(null);
    setImportResult(null);
    try {
      const res = await api.importFromOneDrive();
      setImportResult(res.stats);
      onImportComplete();
    } catch (e: any) {
      setError(e.message || 'Errore durante l\'importazione');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsLoading(true);
    setError(null);
    setImportResult(null);
    try {
      const res = await api.importUploadedFile(file);
      setImportResult(res.stats);
      onImportComplete();
    } catch (e: any) {
      setError(e.message || 'Errore durante l\'importazione');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-[#16181E] border border-[#2F333E] rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-8" onClick={e => e.stopPropagation()}>
        <div className="p-5 bg-[#1A1D24] border-b border-[#252831] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#16A34A]/15 border border-[#16A34A]/35 text-[#4ADE80]">
              <Database className="w-4.5 h-4.5" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#F3F4F6]">
                Sincronizzazione, Import &amp; Backup
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Importazione da OneDrive ed esportazione Excel/JSON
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

        <div className="p-5 sm:p-6 space-y-5">
          {/* OneDrive */}
          <div className="bg-[#111216] border border-[#252831] rounded-xl p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-[#0284C7]/15 text-[#38BDF8] mt-0.5">
                  <Cloud className="w-4.5 h-4.5" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#F3F4F6]">Sincronizzazione OneDrive</h3>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    Rilevamento del file <code className="text-[#F59E0B]">Fumetti.xlsx</code> locale.
                  </p>
                  {oneDriveStatus?.found ? (
                    <div className="mt-2 text-xs text-[#4ADE80] font-mono space-y-0.5">
                      <div className="flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> File trovato
                      </div>
                      <div className="text-[11px] text-[#9CA3AF] break-all">{oneDriveStatus.path}</div>
                    </div>
                  ) : (
                    <div className="mt-2 text-xs text-[#FBBF24] flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> File non rilevato automaticamente
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={handleImportOneDrive}
                disabled={isLoading || !oneDriveStatus?.found}
                className="px-3.5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#F97316] disabled:opacity-40 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>{isLoading ? 'Importazione...' : 'Sincronizza'}</span>
              </button>
            </div>
          </div>

          {/* Manual Upload */}
          <div className="bg-[#111216] border border-[#252831] rounded-xl p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B]">
                <FileSpreadsheet className="w-4.5 h-4.5" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#F3F4F6]">Carica File Excel (.xlsx)</h3>
                <p className="text-xs text-[#9CA3AF]">
                  Importa manualmente un file <code className="text-[#D1D5DB]">.xlsx</code> con fogli annuali
                </p>
              </div>
            </div>

            <label className="px-3.5 py-2 rounded-lg bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#F3F4F6] font-semibold text-xs flex items-center gap-1.5 cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Scegli File</span>
              <input type="file" accept=".xlsx,.xls" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          {importResult && (
            <div className="p-4 rounded-xl bg-[#16A34A]/15 border border-[#16A34A]/35 text-[#4ADE80] text-xs space-y-2">
              <div className="font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Importazione completata
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px]">
                <div className="bg-[#111216] p-2 rounded border border-[#252831]">
                  <div className="text-[#9CA3AF]">Fumetti</div>
                  <div className="text-base font-bold text-white">{importResult.comicsImported}</div>
                </div>
                <div className="bg-[#111216] p-2 rounded border border-[#252831]">
                  <div className="text-[#9CA3AF]">Vendite</div>
                  <div className="text-base font-bold text-white">{importResult.salesImported}</div>
                </div>
                <div className="bg-[#111216] p-2 rounded border border-[#252831]">
                  <div className="text-[#9CA3AF]">Preordini</div>
                  <div className="text-base font-bold text-white">{importResult.hvcImported}</div>
                </div>
                <div className="bg-[#111216] p-2 rounded border border-[#252831]">
                  <div className="text-[#9CA3AF]">Ordini Store</div>
                  <div className="text-base font-bold text-white">{importResult.ordersImported}</div>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#FCA5A5] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Export */}
          <div className="border-t border-[#252831] pt-4">
            <h3 className="text-xs font-bold text-[#D1D5DB] mb-3">Esportazione e Backup</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={api.exportExcelUrl()}
                download="Fumetti_Export.xlsx"
                className="p-3.5 rounded-xl bg-[#111216] hover:bg-[#1A1D24] border border-[#252831] flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-[#16A34A]/15 text-[#4ADE80]">
                    <FileSpreadsheet className="w-4.5 h-4.5" strokeWidth={1.75} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#F3F4F6]">Esporta Excel (.xlsx)</div>
                    <div className="text-[11px] text-[#9CA3AF]">Fumetti, riepiloghi e vendite</div>
                  </div>
                </div>
                <Download className="w-4 h-4 text-[#6B7280] group-hover:text-[#4ADE80]" strokeWidth={1.75} />
              </a>

              <a
                href={api.exportJsonUrl()}
                download="Fumetti_Backup.json"
                className="p-3.5 rounded-xl bg-[#111216] hover:bg-[#1A1D24] border border-[#252831] flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B]">
                    <FileJson className="w-4.5 h-4.5" strokeWidth={1.75} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#F3F4F6]">Backup JSON</div>
                    <div className="text-[11px] text-[#9CA3AF]">Copia completa di tutte le tabelle</div>
                  </div>
                </div>
                <Download className="w-4 h-4 text-[#6B7280] group-hover:text-[#F59E0B]" strokeWidth={1.75} />
              </a>
            </div>
          </div>

          {/* Cloud Sync */}
          <div className="border-t border-[#252831] pt-4">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold text-[#D1D5DB] flex items-center gap-2">
                <Cloud className="w-4 h-4 text-[#38BDF8]" strokeWidth={1.75} />
                <span>Sincronizzazione Cloud Permanente</span>
              </h3>
              {cloudSyncStatus?.provider && cloudSyncStatus.provider !== 'none' && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#16A34A]/15 text-[#4ADE80] border border-[#16A34A]/35">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                  {cloudSyncStatus.provider === 'supabase' ? 'Supabase Storage' : 'GitHub Gist'}
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-[#111216] border border-[#252831] flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#F3F4F6]">
                  {cloudSyncStatus?.provider && cloudSyncStatus.provider !== 'none'
                    ? 'Salvataggio automatico attivo su GitHub Gist'
                    : 'Database locale attivo su disco'}
                </div>
                <div className="text-[11px] text-[#9CA3AF] mt-0.5 font-mono">
                  {cloudSyncStatus?.lastSyncTime
                    ? `Ultimo sync: ${new Date(cloudSyncStatus.lastSyncTime).toLocaleString('it-IT')}`
                    : 'Nessun sync cloud recente'}
                </div>
              </div>

              {cloudSyncStatus?.provider && cloudSyncStatus.provider !== 'none' && (
                <button
                  onClick={handleTriggerCloudSync}
                  disabled={isSyncingCloud}
                  className="px-3 py-1.5 rounded-lg bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#F3F4F6] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`} />
                  <span>{isSyncingCloud ? 'Salvataggio...' : 'Salva Ora'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
