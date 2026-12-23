import { AdminScreen } from "@/components/admin/admin-screen";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/services/auth";
import { logout } from "./actions";

// Cada visita confere quem é: não há o que mostrar de imediato.
export const instant = false;

export default async function PanelPage() {
  const { email } = await requireAdmin();

  return (
    <AdminScreen title="Painel">
      <p className="mt-1 wrap-anywhere text-muted-foreground">
        Você entrou como <strong className="text-foreground">{email}</strong>.
      </p>
      <p className="mt-4 text-pretty">As telas de gestão ainda não existem.</p>
      <form action={logout} className="mt-5">
        <Button type="submit" variant="outline" size="lg" className="w-full">
          Sair
        </Button>
      </form>
    </AdminScreen>
  );
}
