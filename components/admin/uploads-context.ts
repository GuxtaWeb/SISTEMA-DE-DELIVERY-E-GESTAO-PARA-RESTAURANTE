"use client";

import { createContext } from "react";
import type { createUploadGroup } from "@/lib/photos/upload-group";

/** Os envios do PanelForm em volta, onde cada PhotoField se inscreve. */
export const UploadsContext = createContext<ReturnType<
  typeof createUploadGroup
> | null>(null);
