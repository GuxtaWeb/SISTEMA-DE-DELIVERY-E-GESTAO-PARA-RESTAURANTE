const cell = "px-[min(0.5rem,1.5vw)] py-2 align-top";

/** O mesmo conteúdo do desenho. A primeira coluna de cada linha a nomeia. */
export function NumbersTable({
  about,
  caption,
  columns,
  rows,
}: {
  /** Completa o "Ver os números" para quem só ouve: há vários na tela. */
  about: string;
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  return (
    <details>
      <summary className="min-h-11 cursor-pointer rounded-md py-2.5 underline underline-offset-4 focus-visible:outline-2">
        Ver os números<span className="sr-only"> {about}</span>
      </summary>
      {/* Rola de lado em vez de partir um valor no meio. */}
      <div
        role="region"
        aria-label={caption}
        tabIndex={0}
        className="overflow-x-auto focus-visible:outline-2"
      >
        <table className="w-full text-left text-sm wrap-normal tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b">
              {columns.map((column) => (
                <th key={column} scope="col" className={cell}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Dois produtos podem ter o mesmo nome: a chave é a posição. */}
            {rows.map(([name, ...values], position) => (
              <tr key={position} className="border-b last:border-0">
                <th scope="row" className={`${cell} font-normal`}>
                  <span className="block min-w-20 wrap-anywhere">{name}</span>
                </th>
                {values.map((value, column) => (
                  <td key={column} className={cell}>
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
