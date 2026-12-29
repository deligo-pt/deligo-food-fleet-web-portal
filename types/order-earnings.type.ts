/** `GET /payouts/order-earnings` (measured 29 Dec 2026). */
export type TOrderEarning = {
  orderId: string;
  createdAt: string;
  orderStatus: string;
  rider: {
    _id: string;
    userId: string;
    name: string;
    isDeleted: boolean;
    /** False when the rider has left this fleet. */
    isCurrentMember: boolean;
  } | null;
  /** Delivery charge with VAT = the fleet's fee + the rider's share. */
  amounts: { deliveryPool: number; fleetFee: number; riderSlice: number };
  /** DeliGo → fleet: UNLOCKED (none started), PENDING, PAID. */
  fleetPayout: { status: string; payoutId: string | null; paidAt: string | null };
  /** Fleet → rider: AWAITING_FLEET_PAYOUT, READY_TO_SETTLE, … */
  riderSettlement: {
    status: string;
    settlementId: string | null;
    paidAt: string | null;
    draftSettlementId: string | null;
  };
};

/** Of the whole fleet, not of one page. */
export type TEarningsSummary = {
  readyToSettle: number;
  awaitingFleetPayout: number;
  paidToRiders: number;
  underReview: number;
  fleetFees: number;
};

export type TOrderEarnings = { summary: TEarningsSummary; orders: TOrderEarning[] };
