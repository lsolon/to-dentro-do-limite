import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {supabase} from '../lib/supabase';
import type {PlanTier, PlanoInfo} from '../types';

export const ADMIN_VIEW_AS_STORAGE_KEY = 'tdl_admin_ver_como';

export interface PlanoContextValue extends PlanoInfo {
  planoReal: PlanTier;
  planoVisualizado: PlanTier;
  isAdmin: boolean;
  isPro: boolean;
  loading: boolean;
  refreshPlano: () => Promise<void>;
  setPlanoVisualizado: (nextPlano: PlanTier) => void;
  resetPlanoVisualizado: () => void;
}

const DEFAULT_PLANO: PlanoInfo = {
  plano: 'gratis',
  valido_ate: null,
  dias_restantes: null,
};

export function parseStoredPlanTier(raw: string | null | undefined): PlanTier | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'pro' || normalized === 'gratis') {
    return normalized;
  }
  return null;
}

export function resolvePlanoVisualizado(
  planoReal: PlanTier,
  isAdmin: boolean,
  storedViewAs: string | null | undefined
): PlanTier {
  if (!isAdmin) {
    return planoReal;
  }
  const parsed = parseStoredPlanTier(storedViewAs);
  return parsed ?? planoReal;
}

function readSessionViewAs(): PlanTier | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseStoredPlanTier(window.sessionStorage.getItem(ADMIN_VIEW_AS_STORAGE_KEY));
  } catch {
    return null;
  }
}

function writeSessionViewAs(value: PlanTier | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (value === null) {
      window.sessionStorage.removeItem(ADMIN_VIEW_AS_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(ADMIN_VIEW_AS_STORAGE_KEY, value);
    }
  } catch {
    // Ignora falhas de sessionStorage em modo privado restrito
  }
}

export function normalizePlanoResponse(raw: unknown): PlanoInfo {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (!row || typeof row !== 'object') {
    return {...DEFAULT_PLANO};
  }
  const obj = row as Record<string, unknown>;
  const rawPlano = typeof obj.plano === 'string' ? obj.plano.trim().toLowerCase() : 'gratis';
  const plano: PlanTier = rawPlano === 'pro' ? 'pro' : 'gratis';
  const valido_ate =
    typeof obj.valido_ate === 'string' && obj.valido_ate.trim() ? obj.valido_ate.trim() : null;
  const diasNum = Number(obj.dias_restantes);
  const dias_restantes =
    plano === 'pro' && Number.isFinite(diasNum) ? Math.max(0, Math.round(diasNum)) : null;

  return {
    plano,
    valido_ate: plano === 'pro' ? valido_ate : null,
    dias_restantes,
  };
}

const PlanoContext = createContext<PlanoContextValue>({
  ...DEFAULT_PLANO,
  planoReal: 'gratis',
  planoVisualizado: 'gratis',
  isAdmin: false,
  isPro: false,
  loading: false,
  refreshPlano: async () => {},
  setPlanoVisualizado: () => {},
  resetPlanoVisualizado: () => {},
});

interface PlanoProviderProps {
  userId: string | null;
  isAdmin?: boolean;
  adminChecked?: boolean;
  children: React.ReactNode;
}

export const PlanoProvider: React.FC<PlanoProviderProps> = ({
  userId,
  isAdmin = false,
  adminChecked = false,
  children,
}) => {
  const [info, setInfo] = useState<PlanoInfo>(DEFAULT_PLANO);
  const [loading, setLoading] = useState(false);
  const [adminViewAs, setAdminViewAs] = useState<PlanTier | null>(() => readSessionViewAs());

  const refreshPlano = useCallback(async () => {
    if (!userId || !supabase) {
      setInfo(DEFAULT_PLANO);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const {data, error} = await supabase.rpc('tdl_meu_plano');
      if (error) {
        setInfo(DEFAULT_PLANO);
        return;
      }
      setInfo(normalizePlanoResponse(data));
    } catch {
      setInfo(DEFAULT_PLANO);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refreshPlano();
  }, [refreshPlano]);

  // Limpa qualquer escolha salva ao sair da conta ou se confirmado não-admin
  useEffect(() => {
    if (!userId || (adminChecked && !isAdmin)) {
      writeSessionViewAs(null);
      setAdminViewAs(null);
    }
  }, [userId, adminChecked, isAdmin]);

  const planoReal: PlanTier = info.plano;
  const planoVisualizado = resolvePlanoVisualizado(planoReal, isAdmin, adminViewAs);

  const setPlanoVisualizado = useCallback(
    (nextPlano: PlanTier) => {
      if (!isAdmin) return;
      if (nextPlano === planoReal) {
        writeSessionViewAs(null);
        setAdminViewAs(null);
        return;
      }
      writeSessionViewAs(nextPlano);
      setAdminViewAs(nextPlano);
    },
    [isAdmin, planoReal]
  );

  const resetPlanoVisualizado = useCallback(() => {
    writeSessionViewAs(null);
    setAdminViewAs(null);
  }, []);

  return (
    <PlanoContext.Provider
      value={{
        ...info,
        plano: planoVisualizado,
        planoReal,
        planoVisualizado,
        isAdmin,
        isPro: planoVisualizado === 'pro',
        loading,
        refreshPlano,
        setPlanoVisualizado,
        resetPlanoVisualizado,
      }}
    >
      {children}
    </PlanoContext.Provider>
  );
};

export function usePlano(): PlanoContextValue {
  return useContext(PlanoContext);
}
