import { create } from "zustand";
import { TradeCard } from "../types";
import { InventoryItem } from "./useInventoryStore";

export type TradeFinderMode = "self_vault" | "counter_offer" | "other_vault";

export interface TradeFinderTargetUser {
  id: string;
  username: string;
  avatarUrl?: string | null;
  discordId?: string | null;
}

interface CounterOfferLaunchPayload {
  targetUser: TradeFinderTargetUser;
  targetItems: TradeCard[];
  targetAdId?: string;
}

interface OtherVaultLaunchPayload {
  targetUser: TradeFinderTargetUser;
  otherVaultItems: InventoryItem[];
  seedUnitIds?: string[];
}

interface TradeFinderStoreState {
  isOpen: boolean;
  mode: TradeFinderMode;
  seedUnitIds: string[];
  targetUser: TradeFinderTargetUser | null;
  targetAdId: string | null;
  targetItems: TradeCard[];
  otherVaultItems: InventoryItem[];

  openSelfVaultFinder: (seedUnitIds?: string[]) => void;
  openCounterOfferFinder: (payload: CounterOfferLaunchPayload) => void;
  openOtherVaultFinder: (payload: OtherVaultLaunchPayload) => void;
  close: () => void;
}

export const useTradeFinderStore = create<TradeFinderStoreState>((set) => ({
  isOpen: false,
  mode: "self_vault",
  seedUnitIds: [],
  targetUser: null,
  targetAdId: null,
  targetItems: [],
  otherVaultItems: [],

  openSelfVaultFinder: (seedUnitIds = []) =>
    set({
      isOpen: true,
      mode: "self_vault",
      seedUnitIds,
      targetUser: null,
      targetAdId: null,
      targetItems: [],
      otherVaultItems: [],
    }),

  openCounterOfferFinder: ({ targetUser, targetItems, targetAdId }) =>
    set({
      isOpen: true,
      mode: "counter_offer",
      seedUnitIds: [],
      targetUser,
      targetAdId: targetAdId || null,
      targetItems,
      otherVaultItems: [],
    }),

  openOtherVaultFinder: ({
    targetUser,
    otherVaultItems,
    seedUnitIds = [],
  }) =>
    set({
      isOpen: true,
      mode: "other_vault",
      seedUnitIds,
      targetUser,
      targetAdId: null,
      targetItems: [],
      otherVaultItems,
    }),

  close: () =>
    set({
      isOpen: false,
    }),
}));
