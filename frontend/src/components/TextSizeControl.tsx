import { useTextSize, type TextSize } from '@/hooks/usePrefs';

const OPTIONS: Array<[TextSize, string, string]> = [
  ['normal', 'A', 'Letra normal'],
  ['grande', 'A+', 'Letra grande'],
  ['muy-grande', 'A++', 'Letra muy grande'],
];

export function TextSizeControl() {
  const [size, setSize] = useTextSize();
  return (
    <div className="text-size" role="group" aria-label="Tamaño de letra">
      <span className="text-size__label">Letra</span>
      {OPTIONS.map(([key, label, aria]) => (
        <button key={key} className={`text-size__btn ${size === key ? 'is-active' : ''}`} aria-pressed={size === key} aria-label={aria} onClick={() => setSize(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}
