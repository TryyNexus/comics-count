import React, { useState, useEffect } from 'react';
import {
  MonthlySummary,
  PublisherBreakdownItem,
  MonthlyTrendItem,
  YearlyComparisonItem,
  SaleRefund
} from '../types';
import { api } from '../api';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import {
  TrendingUp,
  PieChart as PieIcon,
  Euro,
  Plus,
  Trash2,
  ShoppingBag,
  Calendar
} from 'lucide-react';

interface DashboardViewProps {
  year: string;
  month: string;
  summary: MonthlySummary | null;
  onRefresh: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  year,
  month,
  onRefresh
}) => {
  const [publisherBreakdown, setPublisherBreakdown] = useState<PublisherBreakdownItem[]>([]);
  const [monthlyTrends, setMonthlyTrends] = useState<MonthlyTrendItem[]>([]);
  const [yearlyComparison, setYearlyComparison] = useState<YearlyComparisonItem[]>([]);
  const [sales, setSales] = useState<SaleRefund[]>([]);

  const [saleTitle, setSaleTitle] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [saleChannel, setSaleChannel] = useState('Vinted');
  const [saleNotes, setSaleNotes] = useState('');
  const [isAddingSale, setIsAddingSale] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, [year, month]);

  const loadDashboardData = async () => {
    try {
      const [pubRes, trendRes, yearRes, saleRes] = await Promise.all([
        api.getPublisherBreakdown(year),
        api.getMonthlyTrends(year),
        api.getYearlyComparison(),
        api.getSales(year)
      ]);
      setPublisherBreakdown(pubRes.rows || []);
      setMonthlyTrends(trendRes || []);
      setYearlyComparison(yearRes || []);
      setSales(saleRes || []);
    } catch (e) {
      console.error('Errore caricamento dati dashboard:', e);
    }
  };

  const handleAddSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleTitle.trim() || !salePrice) return;
    try {
      await api.createSale({
        year,
        month,
        title: saleTitle.trim(),
        price: parseFloat(salePrice) || 0,
        channel: saleChannel,
        notes: saleNotes.trim() || undefined
      });
      setSaleTitle('');
      setSalePrice('');
      setSaleNotes('');
      setIsAddingSale(false);
      loadDashboardData();
      onRefresh();
    } catch {
      alert('Errore nel salvataggio della vendita');
    }
  };

  const handleDeleteSale = async (id: number) => {
    if (!confirm('Eliminare questa voce di vendita/rimborso?')) return;
    try {
      await api.deleteSale(id);
      loadDashboardData();
      onRefresh();
    } catch {
      alert('Errore nella cancellazione');
    }
  };

  const CHART_COLORS = ['#38BDF8', '#FB7185', '#C084FC', '#F59E0B', '#4ADE80', '#EA580C', '#94A3B8', '#EAB308'];

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Monthly Spending Bar Chart */}
      <div className="bg-[#1A1D24] border border-[#282B34] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.75} />
              <span>Andamento Spese Mese su Mese ({year})</span>
            </h3>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Confronto della spesa lorda mensile e della spesa netta dopo vendite e rimborsi
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B] inline-block" />
              <span className="text-[#D1D5DB]">Spesa Lorda (€)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#22C55E] inline-block" />
              <span className="text-[#D1D5DB]">Spesa Netta (€)</span>
            </div>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyTrends} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
              <XAxis dataKey="month" stroke="#9CA3AF" fontSize={11} tickLine={false} axisLine={{ stroke: '#282B34' }} />
              <YAxis stroke="#9CA3AF" fontSize={11} tickLine={false} axisLine={{ stroke: '#282B34' }} unit="€" />
              <Tooltip
                contentStyle={{ backgroundColor: '#16181E', borderColor: '#2F333E', borderRadius: '8px', fontSize: '12px', color: '#F3F4F6' }}
                formatter={(val: any) => [`€ ${Number(val).toFixed(2)}`]}
              />
              <Bar dataKey="spent" name="Spesa Lorda" fill="#F59E0B" radius={[3, 3, 0, 0]} />
              <Bar dataKey="net" name="Spesa Netta" fill="#22C55E" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Publisher Donut + Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#1A1D24] border border-[#282B34] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#F3F4F6] flex items-center gap-2 mb-1">
              <PieIcon className="w-4 h-4 text-[#EA580C]" strokeWidth={1.75} />
              <span>Ripartizione per Casa Editrice ({year})</span>
            </h3>
            <p className="text-xs text-[#9CA3AF] mb-4">
              Percentuali e importi suddivisi per editore e canale
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={publisherBreakdown}
                  dataKey="total"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={2.5}
                >
                  {publisherBreakdown.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.color || CHART_COLORS[index % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#16181E', borderColor: '#2F333E', borderRadius: '8px', fontSize: '12px', color: '#F3F4F6' }}
                  formatter={(val: any, name: any, item: any) => [
                    `€ ${Number(val).toFixed(2)} (${item.payload.percentage}%)`,
                    name
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-[#252831]">
            {publisherBreakdown.slice(0, 6).map((item, i) => (
              <div key={i} className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#16181E] border border-[#252831]">
                <div className="flex items-center gap-2 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color || CHART_COLORS[i % CHART_COLORS.length] }}
                  />
                  <span className="text-[#D1D5DB] truncate font-medium">{item.name}</span>
                </div>
                <span className="font-mono text-[#F3F4F6] font-semibold ml-2 shrink-0">{item.percentage}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#1A1D24] border border-[#282B34] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#F3F4F6] flex items-center gap-2 mb-1">
              <Euro className="w-4 h-4 text-[#4ADE80]" strokeWidth={1.75} />
              <span>Dettaglio Spesa per Editore</span>
            </h3>
            <p className="text-xs text-[#9CA3AF] mb-4">
              Importo complessivo e volumi acquistati per editore
            </p>
          </div>

          <div className="overflow-x-auto grow">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#252831] text-[#9CA3AF] uppercase tracking-wider text-[11px]">
                  <th className="pb-2.5">Editore</th>
                  <th className="pb-2.5 text-center">Volumi</th>
                  <th className="pb-2.5 text-right">Spesa (€)</th>
                  <th className="pb-2.5 text-right">% Totale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252831]">
                {publisherBreakdown.map((item, i) => (
                  <tr key={i} className="hover:bg-[#22262F]/50">
                    <td className="py-2.5 font-medium text-[#F3F4F6] flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color || CHART_COLORS[i % CHART_COLORS.length] }}
                      />
                      <span>{item.name}</span>
                    </td>
                    <td className="py-2.5 text-center text-[#9CA3AF] font-mono">{item.count}</td>
                    <td className="py-2.5 text-right font-mono font-semibold text-[#F3F4F6]">€ {item.total.toFixed(2)}</td>
                    <td className="py-2.5 text-right font-mono text-[#F59E0B] font-semibold">{item.percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3. Yearly Comparison */}
      <div className="bg-[#1A1D24] border border-[#282B34] rounded-xl p-5">
        <h3 className="text-sm sm:text-base font-bold text-[#F3F4F6] flex items-center gap-2 mb-1">
          <Calendar className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.75} />
          <span>Confronto Storico Anno su Anno (2023 - 2027)</span>
        </h3>
        <p className="text-xs text-[#9CA3AF] mb-4">
          Spesa lorda, ricavi da vendite/rimborsi e spesa netta per anno
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
          {yearlyComparison.map((yc) => {
            const isCurrent = yc.year === year;
            return (
              <div
                key={yc.year}
                className={`p-4 rounded-xl border ${
                  isCurrent
                    ? 'bg-[#22262F] border-[#F59E0B]/60'
                    : 'bg-[#16181E] border-[#252831]'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-base font-bold text-[#F3F4F6] font-mono">{yc.year}</span>
                  {isCurrent && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30">
                      Attivo
                    </span>
                  )}
                </div>
                <div className="text-lg font-bold text-[#F3F4F6] font-mono">
                  € {yc.net.toFixed(2)} <span className="text-xs text-[#9CA3AF] font-sans font-normal">netti</span>
                </div>
                <div className="text-xs text-[#9CA3AF] mt-2 space-y-1">
                  <div className="flex justify-between">
                    <span>Lordo:</span>
                    <span className="text-[#D1D5DB] font-mono">€ {yc.spent.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#4ADE80]">
                    <span>Vendite:</span>
                    <span className="font-mono">-€ {yc.sales.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-[#252831]">
                    <span>Volumi:</span>
                    <span className="font-mono text-[#D1D5DB]">{yc.count}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Quick Sales / Refunds Ledger */}
      <div className="bg-[#1A1D24] border border-[#282B34] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#4ADE80]" strokeWidth={1.75} />
              <span>Vendite &amp; Rimborsi ({year})</span>
            </h3>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Gli importi registrati riducono automaticamente la spesa netta annuale
            </p>
          </div>
          <button
            onClick={() => setIsAddingSale(!isAddingSale)}
            className="px-3.5 py-2 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2} />
            <span>Registra Vendita</span>
          </button>
        </div>

        {isAddingSale && (
          <form onSubmit={handleAddSale} className="bg-[#13151A] p-4 rounded-xl border border-[#282B34] mb-4 space-y-3">
            <h4 className="text-xs font-bold text-[#F3F4F6]">Nuovo articolo venduto o rimborso</h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  required
                  placeholder="Titolo fumetto o lotto venduto..."
                  value={saleTitle}
                  onChange={e => setSaleTitle(e.target.value)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-xs focus:outline-hidden focus:border-[#F59E0B]"
                />
              </div>
              <div>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Incasso (€)..."
                  value={salePrice}
                  onChange={e => setSalePrice(e.target.value)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-xs font-mono focus:outline-hidden focus:border-[#F59E0B]"
                />
              </div>
              <div>
                <select
                  value={saleChannel}
                  onChange={e => setSaleChannel(e.target.value)}
                  className="w-full bg-[#1A1D24] border border-[#2F333E] rounded-lg px-3 py-2 text-[#F3F4F6] text-xs focus:outline-hidden focus:border-[#F59E0B]"
                >
                  <option value="Vinted">Vinted</option>
                  <option value="Subito">Subito</option>
                  <option value="eBay">eBay</option>
                  <option value="Privato">Scambio Privato</option>
                  <option value="Rimborso">Rimborso / Reso</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsAddingSale(false)}
                className="px-3 py-1.5 text-xs text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold bg-[#16A34A] hover:bg-[#15803D] text-white rounded-lg cursor-pointer"
              >
                Salva Vendita
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#252831] text-[#9CA3AF] uppercase tracking-wider text-[11px]">
                <th className="pb-2">Titolo / Lotto Venduto</th>
                <th className="pb-2">Canale</th>
                <th className="pb-2 text-right">Ricavo (€)</th>
                <th className="pb-2 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#252831]">
              {sales.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-5 text-center text-[#6B7280]">
                    Nessuna vendita registrata per il {year}.
                  </td>
                </tr>
              ) : (
                sales.map((s) => (
                  <tr key={s.id} className="hover:bg-[#22262F]/50">
                    <td className="py-2.5 font-medium text-[#F3F4F6]">{s.title}</td>
                    <td className="py-2.5">
                      <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#16181E] text-[#D1D5DB] border border-[#2F333E]">
                        {s.channel}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-[#4ADE80]">
                      +€ {s.price.toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={() => handleDeleteSale(s.id)}
                        className="text-[#6B7280] hover:text-[#EF4444] cursor-pointer p-1"
                        title="Elimina voce"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" strokeWidth={1.75} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {sales.length > 0 && (
              <tfoot>
                <tr className="border-t border-[#2F333E] font-bold text-[#F3F4F6] bg-[#16181E]">
                  <td colSpan={2} className="py-3 pl-2 text-[#4ADE80]">Totale Vendite {year}</td>
                  <td className="py-3 text-right font-mono text-[#4ADE80] pr-2">
                    +€ {sales.reduce((acc, s) => acc + s.price, 0).toFixed(2)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
