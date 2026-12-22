/** Os dados são inventados: isto fica à vista em todas as páginas da loja. */
export function DemoNotice() {
  return (
    <p className="flex h-(--notice) items-center justify-center bg-foreground px-3 text-center text-xs font-medium text-background">
      Loja de demonstração: pratos e preços são exemplos
    </p>
  );
}
