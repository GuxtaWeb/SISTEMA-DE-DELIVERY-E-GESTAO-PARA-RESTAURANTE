"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { loginSchema, type LoginForm as Login } from "@/lib/validations/login";

type Props = {
  action: (previous: string, formData: FormData) => Promise<string>;
};

const NO_CONNECTION =
  "Não deu para enviar. Confira a internet e tente de novo. Se continuar, recarregue a página.";

export function LoginForm({ action }: Props) {
  // Sem defaultValues: com eles, ao ligar, o que a pessoa ou o gerenciador de
  // senhas já pôs nos campos seria apagado.
  const { register, handleSubmit, formState } = useForm<Login>({
    mode: "onSubmit",
    reValidateMode: "onChange",
    resolver: zodResolver(loginSchema),
  });
  const { errors } = formState;
  // Sem JavaScript, o Next envia por POST e a resposta já vem nesta tela.
  const [firstAnswer, submit] = useActionState(action, "");
  const [answer, setAnswer] = useState(firstAnswer);
  const [isSending, startSending] = useTransition();

  function send(formData: FormData) {
    // Sai antes de voltar, para a mesma resposta ser falada de novo.
    setAnswer("");
    startSending(async () => {
      try {
        setAnswer(await action("", formData));
      } catch (error) {
        // O redirecionamento de quem entrou também chega como erro.
        unstable_rethrow(error);
        setAnswer(NO_CONNECTION);
      }
    });
  }

  return (
    <form
      noValidate
      action={submit}
      onSubmit={(event) => {
        // Impede o envio direto: com JavaScript, os campos são conferidos antes.
        event.preventDefault();
        if (isSending) return;
        const form = event.currentTarget;
        // Fora do envio do próprio formulário, o digitado fica nos campos.
        handleSubmit(
          () => send(new FormData(form)),
          () => setAnswer(""),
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
        {answer && (
          <p className="mt-4 flex animate-roll items-start gap-2 text-sm text-pretty">
            <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            {answer}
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
