/** O lugar do cadastro enquanto ele não chega. */
export function FormSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-[42rem] flex-col gap-4 px-3 py-4">
      <p role="status" className="sr-only">
        Carregando
      </p>
      {[0, 1, 2].map((card) => (
        <div
          key={card}
          aria-hidden="true"
          className="flex flex-col gap-4 rounded-lg border bg-card p-4"
        >
          <span className="h-6 w-40 max-w-full rounded-full bg-secondary" />
          <span className="h-12 rounded-lg bg-muted" />
          <span className="h-12 rounded-lg bg-muted" />
        </div>
      ))}
    </div>
  );
}
