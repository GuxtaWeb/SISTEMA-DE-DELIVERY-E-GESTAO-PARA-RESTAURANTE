"use server";

import { redirect } from "next/navigation";
import { loginSchema } from "@/lib/validations/login";
import { signIn, type SignInResult } from "@/services/auth";

const ANSWERS: Record<Exclude<SignInResult, "ok">, string> = {
  mismatch: "E-mail ou senha não conferem.",
  blocked: "Muitas tentativas. Espere 15 minutos e tente de novo.",
  closed: "A entrada do painel não está ligada.",
  unavailable: "Não foi possível conferir agora. Tente de novo daqui a pouco.",
};

/** Endpoint público: confere os campos de novo e nunca devolve a senha. */
export async function login(
  _previous: string,
  formData: FormData,
): Promise<string> {
  // Campo ausente vira vazio, para a mensagem sair em português.
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  const fields = loginSchema.safeParse({
    email: text("email"),
    password: text("password"),
  });
  if (!fields.success) return fields.error.issues[0].message;

  const result = await signIn(fields.data);
  if (result !== "ok") return ANSWERS[result];
  // Destino fixo: nada do pedido escolhe para onde ir.
  redirect("/admin");
}
