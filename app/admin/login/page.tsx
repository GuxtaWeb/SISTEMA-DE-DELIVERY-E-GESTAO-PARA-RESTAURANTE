import type { Metadata } from "next";
import { AdminScreen } from "@/components/admin/admin-screen";
import styles from "@/components/admin/admin-screen.module.css";
import { LoginForm } from "@/components/admin/login-form";
import { isLoginOpen } from "@/services/auth";
import { getBrand } from "@/services/restaurant";
import { login } from "./actions";
import { LeavePanel } from "./leave-panel";

export const metadata: Metadata = { title: "Entrada" };

/** Pronta do build: o que liga a entrada são as variáveis daquela hora. */
export default async function LoginPage() {
  return (
    <AdminScreen brand={await getBrand()} title="Entrada do painel">
      <LeavePanel />
      <p className="mt-1 text-pretty text-muted-foreground">
        Só para quem trabalha no restaurante.
      </p>
      {isLoginOpen() ? (
        <div className="mt-5">
          <LoginForm action={login} />
        </div>
      ) : (
        <div className={styles.tape}>
          <p className="font-semibold">A entrada não está ligada</p>
          <p className="text-sm text-pretty">
            Avise quem cuida do sistema do restaurante.
          </p>
        </div>
      )}
    </AdminScreen>
  );
}
