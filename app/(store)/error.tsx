"use client";

import { useEffect } from "react";
import { StageMessage } from "@/components/store/stage-message";
import { Button } from "@/components/ui/button";

type Props = { error: unknown; retry: () => void };

export default function StoreError({ error, retry }: Props) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main>
      <StageMessage
        scene="brasa"
        title={["Isso não saiu", "como devia"]}
        text="Tente de novo. Se continuar, volte daqui a pouco."
        action={
          <Button variant="scene" size="lg" onClick={() => retry()}>
            Tentar de novo
          </Button>
        }
      />
    </main>
  );
}
