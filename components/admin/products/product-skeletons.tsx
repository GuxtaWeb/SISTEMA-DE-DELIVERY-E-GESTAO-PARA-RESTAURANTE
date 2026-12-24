/** A mesma forma das telas, para nada pular quando os dados chegam. */
export function ProductListSkeleton({
  label = "Carregando os produtos",
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-2 p-[min(0.75rem,4vw)]">
      <p role="status" className="sr-only">
        {label}
      </p>
      <span aria-hidden="true" className="h-12 rounded-md bg-muted" />
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          aria-hidden="true"
          className="flex gap-3 rounded-lg border bg-card p-3"
        >
          <span className="size-16 rounded-md bg-muted" />
          <span className="flex flex-1 flex-col gap-2 pt-1 pb-24">
            <span className="h-4 w-1/2 rounded-full bg-secondary" />
            <span className="h-3 w-1/4 rounded-full bg-muted" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function ProductFormSkeleton({ label = "Carregando o produto" }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-[min(0.75rem,4vw)]">
      <p role="status" className="sr-only">
        {label}
      </p>
      <span aria-hidden="true" className="h-11 w-48 rounded-md bg-muted" />
      <span aria-hidden="true" className="h-96 rounded-lg border bg-card" />
    </div>
  );
}
