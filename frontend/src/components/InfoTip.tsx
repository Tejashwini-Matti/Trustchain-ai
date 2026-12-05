import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Info } from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';

interface InfoTipProps {
  text: string;
  label?: string;
}

export const InfoTip: React.FC<InfoTipProps> = ({ text, label }) => {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={label ?? text}
        className="inline-flex items-center gap-1 rounded-full p-0.5 text-[var(--tc-text-faint)] transition hover:text-[var(--tc-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--tc-accent)]"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-40 mb-2 w-64 -translate-x-1/2 rounded-lg border border-[var(--tc-border-strong)] bg-[var(--tc-panel)] p-2.5 text-left text-[11px] font-normal leading-relaxed text-[var(--tc-text-soft)] shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
};

interface TechnicalDetailsProps {
  title?: string;
  children: React.ReactNode;
}

export const TechnicalDetails: React.FC<TechnicalDetailsProps> = ({ title, children }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-[var(--tc-border)] bg-[var(--tc-subcard)]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-medium text-[var(--tc-text-muted)] transition hover:text-[var(--tc-text)]"
      >
        <span className="inline-flex items-center gap-2">
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 text-[var(--tc-accent)]" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-[var(--tc-text-faint)]" />
          )}
          {title ?? t('technicalDetailsShort')}
        </span>
        <span className="text-[11px] text-[var(--tc-text-faint)]">
          {open ? t('hideDetails') : t('seeDetails')}
        </span>
      </button>
      {open && (
        <div className="border-t border-[var(--tc-border)] px-4 py-3 text-xs text-[var(--tc-text-muted)]">
          {children}
        </div>
      )}
    </div>
  );
};
