import React from 'react';
import { Shield, X } from 'lucide-react';
import {
  DARK_CREATE_TERMS_META,
  DARK_CREATE_TERMS_SECTIONS,
} from '../../services/TermsContent';
import { useRuntimeStore } from '../../store/runtimeStore';

export const LegalModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isLegalOpen);
  const setOpen = useRuntimeStore((s) => s.setLegalOpen);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[86vh] rounded-2xl bg-[#121622] border border-[#28324A] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#202739] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-400" />
            <span>{DARK_CREATE_TERMS_META.title}</span>
          </h3>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B2233]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-300 leading-relaxed">
          <div className="p-3.5 rounded-xl bg-[#0D111A] border border-[#222B3E] space-y-1.5">
            <div className="text-[11px] text-slate-400">
              <strong className="text-white">Effective Date:</strong>{' '}
              {DARK_CREATE_TERMS_META.effectiveDate} ·{' '}
              <strong className="text-white">Platform:</strong>{' '}
              {DARK_CREATE_TERMS_META.platform}
            </div>
            <p className="text-slate-300">{DARK_CREATE_TERMS_META.welcome}</p>
          </div>

          {DARK_CREATE_TERMS_SECTIONS.map((sec) => (
            <section key={sec.title} className="space-y-1.5">
              <h4 className="font-semibold text-white text-[13px]">{sec.title}</h4>
              {sec.intro && <p className="text-slate-300">{sec.intro}</p>}
              {sec.body && <p className="text-slate-300">{sec.body}</p>}
              {sec.items && sec.items.length > 0 && (
                <ul className="space-y-1.5 pl-4 list-disc marker:text-blue-400">
                  {sec.items.map((item) => (
                    <li key={item.label}>
                      <strong className="text-slate-100">{item.label}:</strong>{' '}
                      <span className="text-slate-300">{item.detail}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-[#202739] flex justify-end">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
