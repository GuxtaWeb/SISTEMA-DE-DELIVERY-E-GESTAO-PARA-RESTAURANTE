import "server-only";
import type { z } from "zod";
import { SAVE_FAILED, SESSION_EXPIRED } from "@/lib/panel/save";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { SaveResult } from "@/types/panel";
import { getAdmin } from "./auth";

export const INVALID_INPUT = "Confira o que foi preenchido e tente de novo.";

/** Os campos do formulário. Lista de argumentos não tem campo. */
type FieldOf<Input> = Input extends readonly unknown[]
  ? never
  : Input extends object
    ? keyof Input & string
    : never;

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];
type Env = NonNullable<ReturnType<typeof getSupabaseEnv>>;

/** O caminho de toda ação que salva: quem é, o que veio e só então gravar. */
export async function savePanel<Schema extends z.ZodType, Data = null>(
  schema: Schema,
  input: unknown,
  save: (
    data: z.output<Schema>,
    supabase: Client,
    env: Env,
  ) => Promise<SaveResult<FieldOf<z.output<Schema>>, Data>>,
): Promise<SaveResult<FieldOf<z.output<Schema>>, Data>> {
  try {
    if (!(await getAdmin())) return { ok: false, error: SESSION_EXPIRED };

    // Vale só onde o schema não tem texto próprio: o do Zod é em inglês.
    const parsed = schema.safeParse(input, { error: () => INVALID_INPUT });
    if (!parsed.success) {
      const { message, path } = parsed.error.issues[0];
      const [field] = path;
      return {
        ok: false,
        error: message,
        ...(typeof field === "string" && {
          field: field as FieldOf<z.output<Schema>>,
        }),
      };
    }

    const env = getSupabaseEnv()!;
    const { supabase } = await createClient(env);
    return await save(parsed.data, supabase, env);
  } catch (error) {
    // Só o código: a mensagem pode trazer o que foi digitado.
    const { code } = (error ?? {}) as { code?: string };
    console.error("Não foi possível salvar.", { code });
    // 42501: o banco recusou a permissão.
    return {
      ok: false,
      error: code === "42501" ? SESSION_EXPIRED : SAVE_FAILED,
    };
  }
}
