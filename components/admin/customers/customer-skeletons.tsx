/** A mesma forma das telas, para nada pular quando os dados chegam. */
export function CustomerListSkeleton() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-2 p-[min(0.75rem,4vw)]">
      <p role="status" className="sr-only">
        Carregando os clientes
      </p>
      <span aria-hidden="true" className="h-20 rounded-lg bg-muted" />
      {[0, 1, 2, 3].map((row) => (
        <span
          key={row}
          aria-hidden="true"
          className="h-24 rounded-lg border bg-card"
        />
      ))}
    </div>
  );
}

export function CustomerDetailSkeleton() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-[min(0.75rem,4vw)]">
      <p role="status" className="sr-only">
        Carregando o cliente
      </p>
      <span aria-hidden="true" className="h-11 w-1/2 rounded-md bg-muted" />
      <span aria-hidden="true" className="h-32 rounded-lg border bg-card" />
      <span aria-hidden="true" className="h-64 rounded-lg border bg-card" />
    </div>
  );
}
