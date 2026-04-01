import { type ReactNode } from 'react';

// ── Glass presets ─────────────────────────────────────────────

export const glass = {
  panel: {
    background: 'rgba(255,255,255,0.42)',
    backdropFilter: 'blur(40px) saturate(200%)',
    WebkitBackdropFilter: 'blur(40px) saturate(200%)',
    border: '1px solid rgba(255,255,255,0.65)',
    boxShadow: '0 2px 20px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.7), inset 0 -0.5px 0 rgba(0,0,0,0.04)',
    borderRadius: '12px',
  } as const,

  thick: {
    background: 'rgba(255,255,255,0.62)',
    backdropFilter: 'blur(60px) saturate(220%)',
    WebkitBackdropFilter: 'blur(60px) saturate(220%)',
    border: '1px solid rgba(255,255,255,0.70)',
    boxShadow: '0 8px 40px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -0.5px 0 rgba(0,0,0,0.04)',
    borderRadius: '16px',
  } as const,

  thin: {
    background: 'rgba(255,255,255,0.28)',
    backdropFilter: 'blur(20px) saturate(160%)',
    WebkitBackdropFilter: 'blur(20px) saturate(160%)',
    border: '1px solid rgba(255,255,255,0.35)',
    boxShadow: '0 2px 12px rgba(0,0,0,0.06), inset 0 0.5px 0 rgba(255,255,255,0.5)',
    borderRadius: '12px',
  } as const,

  sidebar: {
    background: 'rgba(255,255,255,0.35)',
    backdropFilter: 'blur(50px) saturate(200%)',
    WebkitBackdropFilter: 'blur(50px) saturate(200%)',
    borderRight: '1px solid rgba(255,255,255,0.50)',
    boxShadow: 'inset -1px 0 0 rgba(255,255,255,0.3)',
  } as const,

  card: {
    background: 'rgba(255,255,255,0.45)',
    backdropFilter: 'blur(30px) saturate(180%)',
    WebkitBackdropFilter: 'blur(30px) saturate(180%)',
    border: '1px solid rgba(255,255,255,0.60)',
    boxShadow: '0 2px 16px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.65), inset 0 -0.5px 0 rgba(0,0,0,0.03)',
    borderRadius: '14px',
    transition: 'all 0.2s ease',
    '&:hover': {
      background: 'rgba(255,255,255,0.55)',
      boxShadow: '0 4px 24px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -0.5px 0 rgba(0,0,0,0.03)',
      transform: 'translateY(-1px)',
    },
  } as const,

  input: {
    background: 'rgba(255,255,255,0.50)',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
    border: '1px solid rgba(255,255,255,0.55)',
    boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.04), inset 0 0.5px 0 rgba(255,255,255,0.5)',
    borderRadius: '8px',
  } as const,

  dialog: {
    background: 'rgba(255,255,255,0.65)',
    backdropFilter: 'blur(60px) saturate(200%)',
    WebkitBackdropFilter: 'blur(60px) saturate(200%)',
    border: '1px solid rgba(255,255,255,0.70)',
    boxShadow: '0 24px 80px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.8)',
    borderRadius: '16px',
  } as const,

  toolbar: {
    background: 'rgba(255,255,255,0.38)',
    backdropFilter: 'blur(40px) saturate(180%)',
    WebkitBackdropFilter: 'blur(40px) saturate(180%)',
    borderBottom: '1px solid rgba(255,255,255,0.45)',
    boxShadow: 'inset 0 -0.5px 0 rgba(0,0,0,0.04)',
  } as const,

  chip: {
    background: 'rgba(255,255,255,0.40)',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
    border: '1px solid rgba(255,255,255,0.50)',
    boxShadow: 'inset 0 0.5px 0 rgba(255,255,255,0.5)',
  } as const,

  selected: {
    background: 'rgba(0,122,255,0.75)',
    backdropFilter: 'blur(20px) saturate(180%)',
    WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    border: '1px solid rgba(0,122,255,0.40)',
    boxShadow: '0 2px 8px rgba(0,122,255,0.25), inset 0 1px 0 rgba(255,255,255,0.25)',
    color: '#FFFFFF',
  } as const,

  bubbleSent: {
    background: 'rgba(0,122,255,0.80)',
    backdropFilter: 'blur(20px) saturate(180%)',
    WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    border: '1px solid rgba(0,122,255,0.30)',
    boxShadow: '0 2px 8px rgba(0,122,255,0.15), inset 0 1px 0 rgba(255,255,255,0.20)',
    borderRadius: '16px 16px 4px 16px',
    color: '#FFFFFF',
  } as const,

  bubbleReceived: {
    background: 'rgba(255,255,255,0.50)',
    backdropFilter: 'blur(20px) saturate(180%)',
    WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    border: '1px solid rgba(255,255,255,0.60)',
    boxShadow: '0 2px 8px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,0.6)',
    borderRadius: '16px 16px 16px 4px',
  } as const,
};

/** Returns glass presets */
export function useGlass() {
  return glass;
}

/** White background — mount once at app root */
export function LiquidGlassBackdrop() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        backgroundColor: '#FFFFFF',
      }}
    />
  );
}
