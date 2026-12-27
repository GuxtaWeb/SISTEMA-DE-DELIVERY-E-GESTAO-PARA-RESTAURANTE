import { unstable_rethrow } from "next/navigation";
import { localDay } from "@/lib/orders/day";
import { readFinanceView, type FinanceView } from "@/lib/panel/finance-view";
import {
  EXPENSES_HEADER,
  expenseRow,
  reportFileName,
  SALES_HEADER,
  saleRow,
  summaryRows,
} from "@/lib/panel/report-files";
import { reportFiles, type ReportFile } from "@/lib/panel/reports";
import { CSV_BOM, csvFile, csvLine, type CsvCell } from "@/lib/utils/csv";
import { requireAdmin } from "@/services/auth";
import { readFinancialSummary } from "@/services/panel-finance";
import { readAllExpenses, readAllSales } from "@/services/panel-reports";
import { getRestaurant } from "@/services/restaurant";

const PRIVATE = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

/** O link é uma navegação: a recusa aparece para a pessoa como página. */
const refuse = (status: number, text: string) =>
  new Response(text, {
    status,
    headers: { ...PRIVATE, "Content-Type": "text/plain; charset=utf-8" },
  });

/** Os relatórios em CSV, com os mesmos parâmetros de período da tela. */
export async function GET(request: Request) {
  try {
    await requireAdmin();

    const query = new URL(request.url).searchParams;
    const file = reportFiles.find((each) => each === query.get("relatorio"));
    if (!file) return refuse(400, "Este relatório não existe.");

    const { timeZone } = (await getRestaurant()).operation;
    const view = readFinanceView(
      Object.fromEntries(query),
      localDay(new Date(), timeZone),
    );
    const problem =
      view.period.error ??
      (file === "resumo" ? view.comparison?.error : undefined);
    if (problem) return refuse(400, problem);

    const parts = fileParts(file, view, timeZone);
    // Antes da resposta: a falha logo de cara ainda pode dizer que é falha.
    const first = await parts.next();

    return new Response(toStream(first, parts), {
      headers: {
        ...PRIVATE,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${reportFileName(file, view.period)}"`,
      },
    });
  } catch (error) {
    // O desvio de quem não é administrador é um erro do Next: segue adiante.
    unstable_rethrow(error);
    logFailure(error);
    return refuse(
      503,
      "Não deu para montar o arquivo. Volte à tela de relatórios e tente de novo.",
    );
  }
}

/** O serviço só põe o código na mensagem, entre parênteses. */
function logFailure(error: unknown) {
  const code = /\(([A-Z0-9]+)\)\.$/.exec((error as Error).message)?.[1];
  console.error("Não deu para montar o relatório.", { code });
}

async function* fileParts(
  file: ReportFile,
  { period, comparison }: FinanceView,
  timeZone: string,
): AsyncGenerator<string> {
  const { from, to } = period;

  if (file === "resumo") {
    const [current, previous] = await Promise.all(
      [period, comparison!].map((range) =>
        readFinancialSummary({ from: range.from, to: range.to, step: "month" }),
      ),
    );
    yield csvFile(summaryRows(current, previous));
  } else if (file === "vendas") {
    yield* table(
      SALES_HEADER,
      readAllSales({ from, to, timeZone }),
      (sale) => saleRow(sale, timeZone),
    );
  } else {
    yield* table(EXPENSES_HEADER, readAllExpenses({ from, to }), expenseRow);
  }
}

/** Um pedaço por lote. O cabeçalho sai com o primeiro, ou sozinho. */
async function* table<Row>(
  header: string[],
  batches: AsyncGenerator<Row[]>,
  toCells: (row: Row) => CsvCell[],
): AsyncGenerator<string> {
  let start = CSV_BOM + csvLine(header);
  for await (const rows of batches) {
    yield start + rows.map((row) => csvLine(toCells(row))).join("");
    start = "";
  }
  if (start) yield start;
}

/** Cada pedaço só é lido quando o anterior saiu. */
function toStream(
  first: IteratorResult<string>,
  parts: AsyncGenerator<string>,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let ready: IteratorResult<string> | null = first;

  return new ReadableStream({
    async pull(controller) {
      try {
        const part = ready ?? (await parts.next());
        ready = null;
        if (part.done) controller.close();
        else controller.enqueue(encoder.encode(part.value));
      } catch (error) {
        logFailure(error);
        // Derruba a conexão: fechar daria por inteiro um arquivo cortado.
        controller.error(new Error("O relatório parou no meio."));
      }
    },
    async cancel() {
      await parts.return(undefined);
    },
  });
}
