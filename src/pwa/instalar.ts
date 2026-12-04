// Instalar la app (Fase 6): Chrome y Android avisan con "beforeinstallprompt" apenas carga la página,
// así que se captura al arrancar y se guarda para cuando el jugador toque "Instalar".
import { useEffect, useState } from 'react';

interface EventoInstalar extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let pendiente: EventoInstalar | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

/** Se llama una vez al arrancar (main.tsx). */
export function capturarInstalacion(): void {
  globalThis.addEventListener?.('beforeinstallprompt', (e) => {
    e.preventDefault(); // que no aparezca el cartel del navegador: lo mostramos nosotros
    pendiente = e as EventoInstalar;
    avisar();
  });
  globalThis.addEventListener?.('appinstalled', () => {
    pendiente = null;
    avisar();
  });
}

/** ¿Ya está abierta como app instalada? */
export function estaInstalada(): boolean {
  const modo = (m: string) => globalThis.matchMedia?.(`(display-mode: ${m})`).matches;
  return !!(modo('standalone') || modo('fullscreen') || (globalThis.navigator as { standalone?: boolean } | undefined)?.standalone);
}

/** iPhone/iPad con Safari: no hay botón de instalar, hay que explicar cómo. */
export function esIPhone(): boolean {
  const ua = globalThis.navigator?.userAgent ?? '';
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && (globalThis.navigator?.maxTouchPoints ?? 0) > 1);
}

export function usarInstalacion(): { puede: boolean; instalar: () => Promise<boolean> } {
  const [, refrescar] = useState(0);
  useEffect(() => {
    const f = () => refrescar((n) => n + 1);
    oyentes.add(f);
    return () => void oyentes.delete(f);
  }, []);
  return {
    puede: pendiente !== null,
    instalar: async () => {
      if (!pendiente) return false;
      const e = pendiente;
      await e.prompt();
      const { outcome } = await e.userChoice;
      pendiente = null;
      avisar();
      return outcome === 'accepted';
    },
  };
}
