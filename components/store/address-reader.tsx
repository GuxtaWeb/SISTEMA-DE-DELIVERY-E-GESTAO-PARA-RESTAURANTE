"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffectEvent, useLayoutEffect } from "react";

type Props = { onRead: (address: URLSearchParams) => void };

/**
 * Conta o que está no endereço, ao abrir a página e a cada mudança. A página em
 * volta vem pronta do servidor: ler o endereço direto nela faria o React montar
 * tudo de novo no navegador, com as imagens e as entradas se repetindo.
 */
export function AddressReader(props: Props) {
  return (
    <Suspense>
      <Reader {...props} />
    </Suspense>
  );
}

function Reader({ onRead }: Props) {
  const address = useSearchParams();
  const read = useEffectEvent(() =>
    // Do navegador, e não do `address`, que chega depois em toques seguidos.
    onRead(new URLSearchParams(window.location.search)),
  );

  useLayoutEffect(() => read(), [address]);
  return null;
}
