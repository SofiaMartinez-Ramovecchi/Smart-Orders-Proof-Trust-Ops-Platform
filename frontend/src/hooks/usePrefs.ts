import { useEffect, useState } from 'react';

export type TextSize = 'normal' | 'grande' | 'muy-grande';
const SCALE: Record<TextSize, string> = { normal: '100%', grande: '115%', 'muy-grande': '132%' };

export function useTextSize() {
  const [size, setSize] = useState<TextSize>(() => (localStorage.getItem('text-size') as TextSize) || 'normal');
  useEffect(() => {
    document.documentElement.style.fontSize = SCALE[size];
    localStorage.setItem('text-size', size);
  }, [size]);
  return [size, setSize] as const;
}
