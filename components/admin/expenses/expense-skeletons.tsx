/** O lugar do total e da lista enquanto eles não chegam. */
export function ExpenseResultsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="sr-only">
        Carregando as despesas
      </p>
      <div aria-hidden="true" className="h-24 rounded-lg bg-muted" />
      {[0, 1, 2].map((row) => (
        <div key={row} aria-hidden="true" className="h-18 rounded-lg bg-muted" />
      ))}
    </div>
  );
}

export function ExpensesSkeleton() {
  return (
    <>
      <div aria-hidden="true" className="h-28 rounded-lg bg-muted" />
      <ExpenseResultsSkeleton />
    </>
  );
}
