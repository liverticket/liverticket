export default function CheckoutContactPhone({ value, onChange }) {
  return (
    <div className="field">
      <label htmlFor="checkout-contact-phone">Teléfono de contacto</label>
      <input
        id="checkout-contact-phone"
        type="tel"
        autoComplete="tel-national"
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="9 dígitos, ej. 912345678"
        required
      />
    </div>
  );
}
