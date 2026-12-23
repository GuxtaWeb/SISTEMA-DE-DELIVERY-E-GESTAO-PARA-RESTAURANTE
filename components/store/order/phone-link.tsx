/** O telefone do restaurante, pronto para ligar. */
export function PhoneLink({ phone }: { phone: string }) {
  return (
    <a
      href={`tel:${phone.replace(/\D/g, "")}`}
      className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4"
    >
      {phone}
    </a>
  );
}
