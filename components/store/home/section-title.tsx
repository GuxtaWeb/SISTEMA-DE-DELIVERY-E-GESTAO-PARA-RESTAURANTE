type Props = { id: string; title: string; text?: string };

export function SectionTitle({ id, title, text }: Props) {
  return (
    <div className="reveal">
      <h2
        id={id}
        className="font-display text-[clamp(1.75rem,1.1rem+2.9vw,3.25rem)] leading-[1.08] tracking-[-0.01em] text-balance"
      >
        {title}
      </h2>
      {text && (
        <p className="mt-2 max-w-[52ch] text-pretty text-current/75 sm:text-lg/snug">
          {text}
        </p>
      )}
    </div>
  );
}
