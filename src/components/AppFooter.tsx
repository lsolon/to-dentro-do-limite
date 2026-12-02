import React from 'react';
import {formatVersionLabel} from '../lib/version';

export const AppFooter: React.FC = () => {
  return (
    <footer className="no-print mt-10 border-t border-[#E9E5F2] pt-6 pb-8 text-center text-sm text-slate-600">
      <p className="font-medium text-slate-700">
        Este app ajuda a organizar seus recebimentos. Não substitui orientação de um contador.
      </p>
      <p className="mt-1.5 text-xs text-slate-500">Feito por App Routine Tech</p>
      <p className="mt-1 text-[11px] text-slate-400 tabular-nums">{formatVersionLabel()}</p>
    </footer>
  );
};
