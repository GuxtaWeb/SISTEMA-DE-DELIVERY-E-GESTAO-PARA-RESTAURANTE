"use client";

import { Popover } from "@base-ui/react/popover";
import { CircleUserRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Account, type AccountProps } from "./account";

export function AccountMenu(props: AccountProps) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="Sua conta"
        className={buttonVariants({ variant: "bare", size: "icon-lg" })}
      >
        <CircleUserRound strokeWidth={1.75} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="z-50"
        >
          <Popover.Popup
            aria-label="Sua conta"
            className="w-64 max-w-[calc(100vw-1rem)] rounded-lg border border-input bg-popover p-2 text-popover-foreground shadow-lg"
          >
            <Account {...props} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
