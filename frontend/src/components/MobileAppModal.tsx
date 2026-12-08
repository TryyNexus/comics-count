import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  X,
  Smartphone,
  Copy,
  Check,
  ExternalLink,
  Wifi,
  Globe,
  Apple,
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Share2
} from 'lucide-react';

interface MobileAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileAppModal: React.FC<MobileAppModalProps> = ({ isOpen, onClose }) => {
  const [networkInfo, setNetworkInfo] = useState<{
    localIp: string;
    port: number;
    localUrl: string;
    publicUrl: string | null;
    tunnelStatus?: { active: boolean; url: string | null; binaryAvailable: boolean; isStarting: boolean };
  } | null>(null);

  const [connectionMode, setConnectionMode] = useState<'remote' | 'local'>('remote');
  const [copied, setCopied] = useState(false);
  const [activePlatform, setActivePlatform] = useState<'ios' | 'android'>('ios');
  const [loading, setLoading] = useState(true);
  const [isStartingTunnel, setIsStartingTunnel] = useState(false);

  useEffect(() => {
    if (isOpen) loadNetwork();
  }, [isOpen]);

  const loadNetwork = async () => {
    setLoading(true);
    try {
      const data = await api.getNetworkInfo();
      setNetworkInfo(data);
      setConnectionMode(data.publicUrl ? 'remote' : 'local');
    } catch {
      setNetworkInfo({
        localIp: window.location.hostname,
        port: 3001,
        localUrl: `http://${window.location.hostname}:3001`,
        publicUrl: null
      });
      setConnectionMode('local');
    } finally {
      setLoading(false);
    }
  };

  const handleStartOrRefreshTunnel = async () => {
    setIsStartingTunnel(true);
    try {
      const res = await api.startTunnel();
      if (res.url) {
        setNetworkInfo(prev => prev ? { ...prev, publicUrl: res.url } : null);
        setConnectionMode('remote');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsStartingTunnel(false);
    }
  };

  if (!isOpen) return null;

  const activeUrl = connectionMode === 'remote' && networkInfo?.publicUrl
    ? networkInfo.publicUrl
    : (networkInfo?.localUrl || `http://${window.location.hostname}:3001`);

  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(activeUrl)}&margin=12&format=svg`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(activeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-[#16181E] border border-[#2F333E] rounded-2xl max-w-xl w-full p-6 shadow-2xl relative my-8"
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#22262F] cursor-pointer"
        >
          <X className="w-5 h-5" strokeWidth={1.75} />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-lg bg-[#EA580C]/15 border border-[#EA580C]/35 text-[#F97316] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <span>Comics Count per Smartphone</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#16A34A]/15 text-[#4ADE80] border border-[#16A34A]/35">
                PWA
              </span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Apri e installa l'app sul tuo telefono per usarla in fumetteria
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#111216] rounded-lg border border-[#252831] mb-4">
          <button
            onClick={() => setConnectionMode('remote')}
            className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
              connectionMode === 'remote'
                ? 'bg-[#22262F] text-[#F3F4F6] border border-[#323642]'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-[#4ADE80]" strokeWidth={1.75} />
            <span>Ovunque (4G / 5G)</span>
          </button>

          <button
            onClick={() => setConnectionMode('local')}
            className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
              connectionMode === 'local'
                ? 'bg-[#22262F] text-[#F3F4F6] border border-[#323642]'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Wifi className="w-3.5 h-3.5 text-[#38BDF8]" strokeWidth={1.75} />
            <span>Stesso Wi-Fi di Casa</span>
          </button>
        </div>

        <div className="mb-4 text-xs">
          {connectionMode === 'remote' ? (
            <div className="p-3 bg-[#16A34A]/10 border border-[#16A34A]/30 rounded-xl flex items-start gap-2.5 text-[#D1FAE5]">
              <ShieldCheck className="w-4 h-4 shrink-0 text-[#4ADE80] mt-0.5" strokeWidth={1.75} />
              <div>
                <p className="font-semibold text-[#4ADE80]">Accesso Remoto Crittografato (HTTPS)</p>
                <p className="text-[11px] text-[#A7F3D0] mt-0.5">
                  Funziona su rete cellulare 4G/5G e qualsiasi Wi-Fi esterno senza configurazioni.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-[#0284C7]/10 border border-[#0284C7]/30 rounded-xl flex items-start gap-2.5 text-[#BAE6FD]">
              <Wifi className="w-4 h-4 shrink-0 text-[#38BDF8] mt-0.5" strokeWidth={1.75} />
              <div>
                <p className="font-semibold text-[#38BDF8]">Accesso Diretto Wi-Fi Locale</p>
                <p className="text-[11px] text-[#7DD3FC] mt-0.5">
                  Attivo quando telefono e computer sono collegati alla stessa rete domestica.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="bg-[#111216] border border-[#252831] rounded-xl p-4 flex flex-col sm:flex-row items-center gap-5 mb-5">
          <div className="p-2 bg-white rounded-xl shrink-0 flex items-center justify-center">
            {loading || (connectionMode === 'remote' && !networkInfo?.publicUrl && isStartingTunnel) ? (
              <div className="w-32 h-32 flex flex-col items-center justify-center text-[#111216] text-xs gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-[#EA580C]" />
                <span>Generazione...</span>
              </div>
            ) : (
              <img src={qrCodeUrl} alt="QR Code per smartphone" className="w-32 h-32 rounded-lg" />
            )}
          </div>

          <div className="grow space-y-2.5 text-center sm:text-left w-full min-w-0">
            <p className="text-xs text-[#D1D5DB]">
              Inquadra il codice QR con la fotocamera o apri questo indirizzo:
            </p>

            <div className="flex items-center gap-1.5 bg-[#1A1D24] border border-[#2F333E] rounded-lg p-1.5 px-2.5">
              <code className="text-xs font-mono text-[#FBBF24] truncate grow select-all">
                {activeUrl}
              </code>
              <button
                onClick={copyToClipboard}
                className="p-1 rounded hover:bg-[#22262F] text-[#D1D5DB] hover:text-white cursor-pointer"
                title="Copia indirizzo"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <a
                href={activeUrl}
                target="_blank"
                rel="noreferrer"
                className="p-1 rounded hover:bg-[#22262F] text-[#D1D5DB] hover:text-white"
                title="Apri nel browser"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            {copied && <span className="text-[11px] text-[#4ADE80] block font-medium">Indirizzo copiato</span>}

            {connectionMode === 'remote' && !networkInfo?.publicUrl && (
              <button
                onClick={handleStartOrRefreshTunnel}
                disabled={isStartingTunnel}
                className="text-xs px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#F97316] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isStartingTunnel ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>Attiva Tunnel Remoto</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-[#252831] pb-2">
            <h4 className="text-xs font-semibold text-[#D1D5DB] flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.75} />
              <span>Installazione a schermo intero</span>
            </h4>
            <div className="flex gap-1">
              <button
                onClick={() => setActivePlatform('ios')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                  activePlatform === 'ios'
                    ? 'bg-[#EA580C] text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Apple className="w-3 h-3" strokeWidth={1.75} />
                <span>iOS</span>
              </button>
              <button
                onClick={() => setActivePlatform('android')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                  activePlatform === 'android'
                    ? 'bg-[#EA580C] text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Smartphone className="w-3 h-3" strokeWidth={1.75} />
                <span>Android</span>
              </button>
            </div>
          </div>

          {activePlatform === 'ios' ? (
            <div className="space-y-2 text-xs text-[#D1D5DB] bg-[#111216] p-3.5 rounded-xl border border-[#252831]">
              <p>1. Apri il link in <strong>Safari</strong> su iPhone.</p>
              <p className="inline-flex items-center gap-1 flex-wrap">
                2. Tocca <strong>Condividi</strong> (<Share2 className="w-3.5 h-3.5 inline text-[#F59E0B]" />) in basso al centro.
              </p>
              <p>3. Scegli <strong>Aggiungi alla schermata Home</strong> e conferma.</p>
            </div>
          ) : (
            <div className="space-y-2 text-xs text-[#D1D5DB] bg-[#111216] p-3.5 rounded-xl border border-[#252831]">
              <p>1. Apri il link in <strong>Google Chrome</strong>.</p>
              <p>2. Apri il menu in alto a destra e seleziona <strong>Installa app</strong>.</p>
              <p>3. Avvia Comics Count direttamente dalla schermata Home.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
