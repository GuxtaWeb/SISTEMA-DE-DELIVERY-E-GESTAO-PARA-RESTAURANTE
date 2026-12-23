import { z } from "zod";

/** Confere a entrada na tela e, quando ela for ligada, de novo no servidor. */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Diga seu e-mail.")
    // O pipe para no vazio: uma mensagem por vez.
    .pipe(z.email("Confira o e-mail. Exemplo: nome@exemplo.com")),
  // Sem aparar: espaço pode fazer parte da senha.
  password: z.string().min(1, "Digite sua senha."),
});

export type LoginForm = z.infer<typeof loginSchema>;
