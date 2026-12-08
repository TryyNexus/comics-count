import React, { useState, useEffect } from 'react';
import { MonthlySummary } from '../types';
import { Edit2, Check, X } from 'lucide-react';
import { api } from '../api';

interface KPIBannerProps {
  summary: MonthlySummary | null;
  onRefresh: () => void;
}

const fmtEur = (n: number) => `€ ${n.toFixed(2).replace('.', ',')}`;

export const KPIBanner: React.FC<KPIBannerProps> = ({ summary, onRefresh }) => {
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetValue, setBudgetValue] = useState(summary?.budget?.toString() || '');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setBudgetValue(summary?.budget ? summary.budget.toString() : '');
    setIsEditingBudget(false);
  }, [summary?.year, summary?.month, summary?.budget]);

  if (!summary) return null;

  const handleSaveBudget = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setIsSaving(true);
    try {
      const val = parseFloat(budgetValue.replace(',', '.')) || 0;
      await api.setBudget(summary.year, summary.month, val);
      setIsEditingBudget(false);
      onRefresh();
    } catch {
      alert('Errore nel salvataggio del budget');
    } finally {
      setIsSaving(false);
    }
  };

  const hasBudget = summary.budget > 0;
  const budgetProgress = hasBudget
    ? Math.min(100, Math.round((summary.monthlySpent / summary.budget) * 100))
    : summary.monthlyCount > 0
    ? Math.min(100, Math.round((summary.monthlyReadCount / summary.monthlyCount) * 100))
    : 0;

  const isOverBudget = hasBudget && summary.monthlySpent > summary.budget;

  return (
    <section className="bg-[#1A1D24] border border-[#282B34] rounded-xl px-4 py-3.5 mb-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {/* Inline Budget & Monthly Spending Figures */}
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1.5 text-[13px] text-[#9CA3AF]">
          <div className="flex items-baseline gap-1.5">
            <span>Speso {summary.month}:</span>
            <strong className="text-[#F3F4F6] font-mono font-semibold">
              {fmtEur(summary.monthlySpent)}
            </strong>

            {!isEditingBudget ? (
              hasBudget ? (
                <button
                  onClick={() => {
                    setBudgetValue(summary.budget.toString());
                    setIsEditingBudget(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer ml-0.5"
                  title="Modifica budget mensile"
                >
                  <span>su budget</span>
                  <span className="font-mono text-[#D1D5DB]">{fmtEur(summary.budget)}</span>
                  <span className={`font-mono font-semibold ${isOverBudget ? 'text-[#EF4444]' : 'text-[#F59E0B]'}`}>
                    ({budgetProgress}%)
                  </span>
                  <Edit2 className="w-3 h-3 ml-0.5" strokeWidth={1.75} />
                </button>
              ) : (
                <button
                  onClick={() => {
                    setBudgetValue('');
                    setIsEditingBudget(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#F59E0B] hover:text-[#FBBF24] font-medium cursor-pointer ml-1"
                >
                  <Edit2 className="w-3 h-3" strokeWidth={1.75} />
                  <span>Imposta budget</span>
                </button>
              )
            ) : (
              <form onSubmit={handleSaveBudget} className="inline-flex items-center gap-1.5 ml-1">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="140.00"
                  value={budgetValue}
                  onChange={(e) => setBudgetValue(e.target.value)}
                  className="w-24 bg-[#13151A] border border-[#F59E0B] rounded-md px-2 py-0.5 text-xs font-mono text-[#F3F4F6] focus:outline-hidden"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={isSaving}
                  className="p-1 rounded-md bg-[#16A34A] hover:bg-[#15803D] text-white cursor-pointer disabled:opacity-50"
                  title="Salva budget"
                >
                  <Check className="w-3 h-3" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingBudget(false)}
                  className="p-1 rounded-md bg-[#22262F] hover:bg-[#2B303B] text-[#9CA3AF] hover:text-white cursor-pointer"
                  title="Annulla"
                >
                  <X className="w-3 h-3" strokeWidth={2} />
                </button>
              </form>
            )}
          </div>

          <span className="hidden sm:inline text-[#2F333E]">|</span>

          <div className="flex items-baseline gap-1.5">
            <span>Albi:</span>
            <strong className="text-[#F3F4F6] font-mono font-semibold">{summary.monthlyCount}</strong>
            <span className="text-xs text-[#6B7280] font-mono">
              ({summary.monthlyReadCount} letti)
            </span>
          </div>

          <span className="hidden sm:inline text-[#2F333E]">|</span>

          <div className="flex items-baseline gap-1.5">
            <span>Anno {summary.year}:</span>
            <strong className="text-[#F3F4F6] font-mono font-semibold">{fmtEur(summary.annualSpent)}</strong>
            <span className="text-xs text-[#6B7280] font-mono">({summary.annualCount} albi)</span>
          </div>

          {(summary.monthlySales > 0 || summary.annualSales > 0) && (
            <>
              <span className="hidden sm:inline text-[#2F333E]">|</span>
              <div className="flex items-baseline gap-1.5">
                <span>Vendite {summary.monthlySales > 0 ? summary.month : summary.year}:</span>
                <strong className="text-[#4ADE80] font-mono font-semibold">
                  +{fmtEur(summary.monthlySales > 0 ? summary.monthlySales : summary.annualSales)}
                </strong>
              </div>
            </>
          )}
        </div>

        {/* Net Balance Highlight */}
        <div className="flex items-baseline gap-2 text-[13px] shrink-0">
          <span className="text-[#9CA3AF]">Netto {summary.month}:</span>
          <strong className="text-sm font-mono font-semibold text-[#4ADE80]">
            {fmtEur(summary.monthlyNet)}
          </strong>
        </div>
      </div>

      {/* Horizontal Progress Track */}
      <div className="mt-2.5 flex items-center gap-3">
        <div className="flex-1 h-1.5 rounded-full bg-[#111216] border border-[#252831] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${
              hasBudget
                ? isOverBudget
                  ? 'bg-[#EF4444]'
                  : 'bg-[#F59E0B]'
                : 'bg-[#22C55E]'
            }`}
            style={{ width: `${budgetProgress}%` }}
          />
        </div>
        <span className="text-[11px] font-mono text-[#6B7280] shrink-0">
          {hasBudget
            ? isOverBudget
              ? `Oltre budget di ${fmtEur(summary.monthlySpent - summary.budget)}`
              : `Residuo: ${fmtEur(Math.max(0, summary.budget - summary.monthlySpent))}`
            : `${budgetProgress}% letti nel mese`}
        </span>
      </div>
    </section>
  );
};
