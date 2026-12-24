import { brand } from "@/config/brand";
import type { Restaurant, Weekday } from "@/types/restaurant";

const everyDay: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/**
 * Restaurante de EXEMPLO. Bairros, taxas e horários são inventados para as
 * regras terem o que mostrar. Telefone e endereço ficam vazios de propósito.
 */
export const demoRestaurant: Restaurant = {
  name: brand.name,
  description: brand.description,
  logo: null,
  whatsapp: null,
  isDemo: true,
  operation: {
    mode: "schedule",
    timeZone: "America/Sao_Paulo",
    scheduleDays: null,
    shifts: everyDay.map((weekday) => ({
      weekday,
      opensAt: "10:00",
      closesAt: "01:00",
    })),
  },
  delivery: {
    cityCepRanges: [{ from: "12345000", to: "12345999" }],
    defaultFeeCents: 800,
    defaultMinOrderCents: 2500,
    zones: [
      {
        id: "centro",
        name: "Centro",
        neighborhoods: ["Centro", "Vila Nova"],
        cepRanges: [{ from: "12345000", to: "12345399" }],
        feeCents: 500,
        minOrderCents: null,
        etaMinutes: 35,
        isActive: true,
      },
      {
        id: "jardins",
        name: "Jardins",
        neighborhoods: ["Jardim das Flores", "Jardim Alegre"],
        cepRanges: [{ from: "12345400", to: "12345799" }],
        feeCents: 800,
        minOrderCents: null,
        etaMinutes: 45,
        isActive: true,
      },
      {
        id: "chacaras",
        name: "Chácaras",
        neighborhoods: ["Chácara Boa Vista"],
        cepRanges: [{ from: "12345800", to: "12345899" }],
        feeCents: 1200,
        minOrderCents: 4000,
        etaMinutes: 60,
        isActive: true,
      },
    ],
  },
  acceptsPickup: true,
  pickupMinutes: 25,
  payments: ["pix", "cash", "card"],
  phone: null,
  address: null,
};
