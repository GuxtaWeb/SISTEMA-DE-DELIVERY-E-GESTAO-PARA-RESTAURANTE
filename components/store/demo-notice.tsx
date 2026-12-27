/** Os dados são inventados: isto fica à vista em todas as páginas da loja. */
export function DemoNotice() {
  return (
    <aside
      aria-label="Aviso"
      className="flex min-h-(--notice) items-center justify-center bg-foreground px-3 text-center max-[19rem]:py-2 text-xs font-medium text-background"
    >
      <p>Loja de demonstração: todos os dados são exemplos</p>
    </aside>
  );
}
