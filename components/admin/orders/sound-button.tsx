"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { soundStore, turnSoundOff, turnSoundOn, wake } from "./sound";

/** No cabeçalho de toda tela. Os pedidos novos tocam sozinhos quando ligado. */
export function SoundButton() {
  const isOn = useSyncExternalStore(
    soundStore.subscribe,
    soundStore.get,
    () => false,
  );

  useEffect(() => {
    if (!isOn) return;
    const check = async () => {
      if (document.visibilityState === "visible" && !(await wake())) {
        turnSoundOff();
      }
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [isOn]);

  const Icon = isOn ? Volume2 : VolumeX;
  return (
    <Button
      variant={isOn ? "secondary" : "outline"}
      className="min-h-11"
      onClick={() => (isOn ? turnSoundOff() : void turnSoundOn())}
    >
      <Icon strokeWidth={1.75} aria-hidden="true" />
      {isOn ? "Som ligado" : "Ativar som"}
    </Button>
  );
}
