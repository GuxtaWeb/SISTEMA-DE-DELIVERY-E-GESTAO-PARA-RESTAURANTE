/** A mesma forma das telas, para nada pular quando os dados chegam. */
export function CategoryListSkeleton() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-2 p-[min(0.75rem,4vw)]">
      <p role="status" className="sr-only">
        Carregando as categorias
      </p>
      {[0, 1, 2, 3].map((row) => (
        <div
          key={row}
          aria-hidden="true"
          className="flex gap-3 rounded-lg border bg-card py-3 pr-3 pl-13"
        >
          <span className="h-11 w-16 rounded-md bg-muted" />
          <span className="flex flex-1 flex-col gap-2 pt-1 pb-14">
            <span className="h-4 w-1/2 rounded-full bg-secondary" />
            <span className="h-3 w-1/3 rounded-full bg-muted" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function CategoryFormSkeleton() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-[min(0.75rem,4vw)]">
      <p role="status" className="sr-only">
        Carregando a categoria
      </p>
      <span aria-hidden="true" className="h-11 w-48 rounded-md bg-muted" />
      <span aria-hidden="true" className="h-96 rounded-lg border bg-card" />
    </div>
  );
}
