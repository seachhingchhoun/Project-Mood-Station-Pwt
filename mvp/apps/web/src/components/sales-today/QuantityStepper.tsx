import minusIcon from '../../assets/sales-today/minus.svg';
import plusIcon from '../../assets/sales-today/plus.svg';

interface Props {
  name: string;
  qty: number;
  onChange: (next: number) => void;
  /** Optional word inserted into the aria-labels, e.g. ' pemakaian' → "Kurangi pemakaian X". */
  labelNoun?: string;
}

export function QuantityStepper({ name, qty, onChange, labelNoun = '' }: Props) {
  return <div className="st-stepper">
    <button type="button" className="st-stepper-btn st-stepper-minus" aria-label={`Kurangi${labelNoun} ${name}`} disabled={qty === 0} onClick={() => onChange(qty - 1)}>
      <img src={minusIcon} alt="" width={16} height={16} />
    </button>
    <span className={`st-stepper-qty${qty > 0 ? ' is-active' : ''}`} aria-live="polite">{qty}</span>
    <button type="button" className="st-stepper-btn st-stepper-plus" aria-label={`Tambah${labelNoun} ${name}`} onClick={() => onChange(qty + 1)}>
      <img src={plusIcon} alt="" width={16} height={16} />
    </button>
  </div>;
}
