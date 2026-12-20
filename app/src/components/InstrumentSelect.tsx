import { INSTRUMENTS, type InstrumentId } from '../audio/instruments';

/** Lista desplegable para elegir guitarra o bajo. */
export function InstrumentSelect({
  value,
  onChange,
  disabled,
}: {
  value: InstrumentId;
  onChange: (id: InstrumentId) => void;
  disabled?: boolean;
}) {
  return (
    <label className="instrument-select">
      <span className="setting-label">Tu instrumento</span>
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as InstrumentId)}>
        {INSTRUMENTS.map((i) => (
          <option key={i.id} value={i.id}>
            {i.name}
          </option>
        ))}
      </select>
    </label>
  );
}
