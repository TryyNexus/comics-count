import React, { useState, useEffect } from 'react';
import { X, Calendar, Check } from 'lucide-react';

interface MonthYearPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentYear: string;
  currentMonth: string;
  onSelect: (year: string, month: string) => void;
  months: string[];
  years: string[];
}

export const MonthYearPickerModal: React.FC<MonthYearPickerModalProps> = ({
  isOpen,
  onClose,
  currentYear,
  currentMonth,
  onSelect,
  months,
  years
}) => {
  const [selectedYear, setSelectedYear] = useState(currentYear);

  useEffect(() => {
    if (isOpen) {
      setSelectedYear(currentYear);
    }
  }, [isOpen, currentYear]);

  if (!isOpen) return null;

  const handleMonthClick = (m: string) => {
    onSelect(selectedYear, m);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#16181E] border border-[#2F333E] rounded-t-2xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl relative"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.25rem)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="sm:hidden w-12 h-1 bg-[#323642] rounded-full mx-auto -mt-2 mb-4" />

        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/35 flex items-center justify-center">
              <Calendar className="w-4.5 h-4.5" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F3F4F6]">Scegli Mese e Anno</h3>
              <p className="text-xs text-[#9CA3AF]">Seleziona il periodo contabile</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#22262F] cursor-pointer"
            aria-label="Chiudi"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="mb-4">
          <label className="text-xs font-semibold text-[#9CA3AF] mb-1.5 block">Anno</label>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {years.map(y => {
              const isSelected = selectedYear === y;
              return (
                <button
                  key={y}
                  onClick={() => setSelectedYear(y)}
                  className={`flex-1 min-w-[60px] py-2 px-3 rounded-lg text-xs font-mono font-bold cursor-pointer border ${
                    isSelected
                      ? 'bg-[#EA580C] border-[#EA580C] text-white'
                      : 'bg-[#1A1D24] border-[#282B34] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {y}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#9CA3AF] mb-1.5 block">Mese</label>
          <div className="grid grid-cols-3 gap-2">
            {months.map((m) => {
              const isCurrent = currentMonth === m && currentYear === selectedYear;
              return (
                <button
                  key={m}
                  onClick={() => handleMonthClick(m)}
                  className={`min-h-[44px] py-2.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer border ${
                    isCurrent
                      ? 'bg-[#F59E0B] border-[#F59E0B] text-[#111216]'
                      : 'bg-[#1A1D24] hover:bg-[#22262F] text-[#D1D5DB] border-[#282B34]'
                  }`}
                >
                  <span>{m}</span>
                  {isCurrent && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#252831] flex items-center justify-between gap-2 text-xs">
          <button
            onClick={() => {
              const now = new Date();
              const thisYear = String(now.getFullYear());
              const thisMonth = months[now.getMonth()] || 'Gennaio';
              if (years.includes(thisYear)) {
                onSelect(thisYear, thisMonth);
                onClose();
              }
            }}
            className="py-1.5 px-3 rounded-lg text-[#F59E0B] hover:bg-[#F59E0B]/10 font-semibold cursor-pointer"
          >
            Mese corrente
          </button>

          <button
            onClick={onClose}
            className="py-1.5 px-4 rounded-lg bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#F3F4F6] font-semibold cursor-pointer"
          >
            Annulla
          </button>
        </div>
      </div>
    </div>
  );
};
