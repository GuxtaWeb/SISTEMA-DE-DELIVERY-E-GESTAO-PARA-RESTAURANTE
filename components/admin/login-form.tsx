"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { loginSchema, type LoginForm as Login } from "@/lib/validations/login";

const NOT_CONNECTED =
  "Os campos estão certos, mas a entrada ainda não foi ligada. Nada foi enviado.";

export function LoginForm() {
  // Sem defaultValues: com eles, ao ligar, o que a pessoa ou o gerenciador de
  // senhas já pôs nos campos seria apagado.
  const { register, handleSubmit, formState } = useForm<Login>({
    mode: "onSubmit",
    reValidateMode: "onChange",
    resolver: zodResolver(loginSchema),
  });
  const { errors } = formState;
  const [answer, setAnswer] = useState("");
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pending.current), []);

  if (answer && (errors.email || errors.password)) setAnswer("");

  // O card 12 põe aqui a resposta do servidor ("e-mail ou senha não conferem",
  // "muitas tentativas"). O texto sai antes de voltar, para ser falado de novo.
  function respond(text: string) {
    clearTimeout(pending.current);
    setAnswer("");
    if (text) pending.current = setTimeout(() => setAnswer(text), 100);
  }

  return (
    // Fora de um <dialog>, o método dialog não envia nada: sem JavaScript, a
    // senha não vai para o endereço nem para o servidor.
    <form
      noValidate
      method="dialog"
      onSubmit={(event) =>
        handleSubmit(
          () => respond(NOT_CONNECTED),
          () => respond(""),
        )(event)
      }
    >
      <noscript>
        <p className="mb-4 font-semibold">
          Para entrar, ative o JavaScript do navegador.
        </p>
      </noscript>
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
      <Button type="submit" size="lg" className="mt-5 w-full">
        Entrar
      </Button>
    </form>
  );
}
