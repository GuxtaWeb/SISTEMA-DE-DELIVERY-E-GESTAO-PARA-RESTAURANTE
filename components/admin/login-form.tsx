"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { loginSchema, type LoginForm as Login } from "@/lib/validations/login";

type Props = {
  action: (previous: string, formData: FormData) => Promise<string>;
};

export function LoginForm({ action }: Props) {
  // Sem defaultValues: com eles, ao ligar, o que a pessoa ou o gerenciador de
  // senhas já pôs nos campos seria apagado.
  const { register, handleSubmit, formState } = useForm<Login>({
    mode: "onSubmit",
    reValidateMode: "onChange",
    resolver: zodResolver(loginSchema),
  });
  const { errors } = formState;
  const [answer, send, isSending] = useActionState(action, "");
  // Depois de um envio com campo errado, a resposta anterior já não vale.
  const [isStale, setStale] = useState(false);
  // Sai enquanto envia e volta depois, para a mesma resposta ser falada de novo.
  const shown = isSending || isStale ? "" : answer;

  return (
    // Sem JavaScript, o Next envia por POST e a resposta volta nesta tela.
    <form
      noValidate
      action={send}
      onSubmit={(event) => {
        // Impede o envio direto: com JavaScript, os campos são conferidos antes.
        event.preventDefault();
        if (isSending) return;
        const form = event.currentTarget;
        handleSubmit(
          () => {
            setStale(false);
            // Fora do envio do próprio formulário, o digitado fica nos campos.
            startTransition(() => send(new FormData(form)));
          },
          () => setStale(true),
        )(event);
      }}
    >
      <Field
        label="E-mail"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        error={errors.email?.message}
        {...register("email")}
      />
      <Field
        label="Senha"
        type="password"
        autoComplete="current-password"
        required
        className="mt-4"
        error={errors.password?.message}
        {...register("password")}
      />
      <div role="alert">
        {shown && (
          <p className="mt-4 flex animate-roll items-start gap-2 text-sm text-pretty">
            <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            {shown}
          </p>
        )}
      </div>
      {/* aria-disabled, e não disabled, que tiraria o foco do botão. */}
      <Button
        type="submit"
        size="lg"
        className="mt-5 w-full aria-disabled:opacity-50"
        aria-disabled={isSending || undefined}
      >
        {isSending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
