/* eslint-disable @typescript-eslint/no-explicit-any */

'use client'

/**
 * All Deliveries (5 Dec 2026): a status filter (Delivered by default), the
 * orders grouped by rider — Order Id and Amount, and the rider's total under
 * each — and the total of all riders at the end.
 *
 * No customer name (16 Dec 2026): a fleet manager does not need to see who
 * ordered. The API still sends `customerId`; dropping it is for the backend.
 *
 * Amount is the delivery charge the customer paid, VAT included
 * (`delivery.totalDeliveryCharge`), the same € the cards used to show.
 *
 * Earnings (29 Dec 2026): each order also shows what the fleet and the rider
 * earn and how far both payments are, from `GET /payouts/order-earnings`. It
 * only knows delivered orders, so those columns are hidden when none has it.
 */

import DashboardPageHeader from '@/components/common/DashboardPageHeader/DashboardPageHeader';
import AllFilters from '@/components/Filtering/AllFilters';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/hooks/use-translation';
import { getSortOptions } from '@/utils/sortOptions';
import { StatusPill } from '@/utils/statusPill';
import { deliveryDistance, deliveryFee } from '@/utils/deliveryStats';
import { formatDateTime, removeUnderscore } from '@/utils/formatter';
import type { TOrderEarning, TOrderEarnings } from '@/types/order-earnings.type';
import { motion } from 'framer-motion';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useTransition } from 'react';

type Status = 'DELIVERED' | 'ON_THE_WAY' | 'PENDING' | 'CANCELED' | 'ALL';

const money = (n: number) => `€${n.toFixed(2)}`;
const amountOf = (order: any) => Number(deliveryFee(order)) || 0;
const personName = (p: any) =>
    [p?.name?.firstName, p?.name?.lastName].filter((s) => s && String(s).trim()).join(' ').trim();

// [text, colours] of a payment's status; an unknown one is shown in its own words.
const FLEET_PAYOUT: Record<string, [string, string]> = {
    UNLOCKED: ['ad_payout_not_started', 'bg-gray-100 text-gray-600'],
    PENDING: ['ad_payout_pending', 'bg-amber-50 text-amber-700'],
    PAID: ['ad_payout_paid', 'bg-green-50 text-green-700'],
};
const RIDER_SETTLEMENT: Record<string, [string, string]> = {
    AWAITING_FLEET_PAYOUT: ['ad_settle_waiting', 'bg-gray-100 text-gray-600'],
    READY_TO_SETTLE: ['ad_settle_ready', 'bg-blue-50 text-blue-700'],
    PENDING: ['ad_payout_pending', 'bg-amber-50 text-amber-700'],
    UNDER_REVIEW: ['ad_under_review', 'bg-amber-50 text-amber-700'],
    PAID: ['ad_payout_paid', 'bg-green-50 text-green-700'],
};

const PaymentStatus = ({ labels, status, paidAt, reference }: {
    labels: Record<string, [string, string]>;
    status: string;
    paidAt: string | null;
    reference?: string | null;
}) => {
    const { t } = useTranslation();
    const known = labels[status];
    return (
        <div className="flex flex-col items-start gap-0.5">
            <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${known?.[1] ?? 'bg-gray-100 text-gray-600'}`}>
                {known ? t(known[0]) : removeUnderscore(status) || '—'}
            </span>
            {paidAt && <span className="whitespace-nowrap text-xs text-gray-400">{formatDateTime(paidAt)}</span>}
            {reference && <span className="font-mono text-xs text-gray-400">{reference}</span>}
        </div>
    );
};

const AllDeliveries = ({ orders, earnings, status, failed }: {
    orders: any[];
    earnings: TOrderEarnings | null;
    status: Status;
    failed: boolean;
}) => {
    const { t } = useTranslation();
    const sortOptions = getSortOptions(t);
    const router = useRouter();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();

    const statusOptions: { value: Status; label: string }[] = [
        { value: 'DELIVERED', label: t('delivered') },
        { value: 'ON_THE_WAY', label: t('on_the_way') },
        { value: 'PENDING', label: t('pending_pickup') },
        { value: 'CANCELED', label: t('cancelled') },
        { value: 'ALL', label: t('all') },
    ];

    const chooseStatus = (value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (value === 'DELIVERED') params.delete('orderStatus');
        else params.set('orderStatus', value);
        params.delete('page');
        startTransition(() => router.push(`?${params.toString()}`));
    };

    const earningOf = useMemo(
        () => new Map<string, TOrderEarning>((earnings?.orders ?? []).map((e) => [e.orderId, e])),
        [earnings],
    );
    const showEarnings = orders.some((order) => earningOf.has(order.orderId));
    const settledView = status === 'DELIVERED' || status === 'ALL';

    /** The fleet's and the riders' share of these orders; null when none is known. */
    const shares = (list: any[]) => {
        const known = list.flatMap((order) => earningOf.get(order.orderId) ?? []);
        if (!known.length) return null;
        return {
            fleet: known.reduce((sum, e) => sum + e.amounts.fleetFee, 0),
            rider: known.reduce((sum, e) => sum + e.amounts.riderSlice, 0),
        };
    };

    // One group per rider, in A→Z order; orders without a rider last.
    const groups = useMemo(() => {
        const byRider = new Map<string, { key: string; name: string; code: string; orders: any[]; total: number }>();
        for (const order of orders) {
            const rider = order?.deliveryPartnerId;
            const key = rider?._id ? String(rider._id) : '__none__';
            if (!byRider.has(key)) {
                byRider.set(key, {
                    key,
                    name: key === '__none__' ? t('ad_no_rider') : personName(rider) || rider?.userId || '—',
                    code: rider?.userId || '',
                    orders: [],
                    total: 0,
                });
            }
            const group = byRider.get(key)!;
            group.orders.push(order);
            group.total += amountOf(order);
        }
        return [...byRider.values()].sort((a, b) =>
            a.key === '__none__' ? 1 : b.key === '__none__' ? -1 : a.name.localeCompare(b.name),
        );
    }, [orders, t]);

    const grandTotal = groups.reduce((sum, g) => sum + g.total, 0);
    const grandShares = shares(orders);
    const summaryCards: [string, number][] = earnings
        ? [
            ['ad_sum_fleet_fees', earnings.summary.fleetFees],
            ['ad_sum_ready', earnings.summary.readyToSettle],
            ['ad_sum_waiting', earnings.summary.awaitingFleetPayout],
            ['ad_sum_paid', earnings.summary.paidToRiders],
            ['ad_under_review', earnings.summary.underReview],
        ]
        : [];
    const orderCount = (n: number) => `${n} ${n === 1 ? t('ad_order_one') : t('ad_orders')}`;

    return (
        <div>
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
                <DashboardPageHeader title={t("all_deliveries")} desc={t("track_every_delivery")} />
            </motion.div>

            <AllFilters
                sortOptions={sortOptions}
                actions={
                    <div className="w-48" data-testid="ad-status-filter">
                        <Select value={status} onValueChange={chooseStatus} disabled={isPending}>
                            <SelectTrigger className="w-full bg-white" aria-label={t('status')}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {statusOptions.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                        {t('status')}: {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                }
            />

            {settledView && !failed && !earnings && (
                <p role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    {t('ad_earnings_failed')}
                </p>
            )}

            {settledView && earnings && (
                <section className="mb-5" data-testid="ad-summary">
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                        {summaryCards.map(([label, amount]) => (
                            <div key={label} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                                <div className="text-sm text-gray-500">{t(label)}</div>
                                <div className="mt-1 text-xl font-bold tabular-nums text-gray-900">{money(amount)}</div>
                            </div>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-gray-500">{t('ad_summary_hint')}</p>
                </section>
            )}

            {(failed || groups.length === 0) && (
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 text-center">
                    <h1 className='text-xl font-semibold italic'>{t("no_results_found")}</h1>
                </div>
            )}

            <div className={`space-y-5 transition-opacity ${isPending ? 'opacity-50' : ''}`}>
                {groups.map((group) => {
                    const groupShares = shares(group.orders);
                    return (
                    <section
                        key={group.key}
                        data-testid="ad-rider-group"
                        className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"
                    >
                        <header className="flex items-center gap-3 border-b border-gray-100 bg-pink-50/60 px-5 py-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DC3173] text-sm font-semibold text-white">
                                {group.key === '__none__'
                                    ? '—'
                                    : group.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="truncate font-semibold text-gray-900">{group.name}</div>
                                {group.code && <div className="text-xs text-gray-500">#{group.code}</div>}
                            </div>
                            <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-gray-600">
                                {orderCount(group.orders.length)}
                            </span>
                        </header>

                        <div className="overflow-x-auto">
                            <table className={`w-full text-sm ${showEarnings ? 'min-w-245 table-fixed' : ''}`}>
                                <thead>
                                    <tr className="text-left text-xs uppercase tracking-wide text-gray-400">
                                        <th className="w-64 px-5 py-2 font-medium">{t('order_id')}</th>
                                        <th className="px-5 py-2 text-right font-medium">{t('ad_delivery_charge')}</th>
                                        {showEarnings && (
                                            <>
                                                <th className="px-5 py-2 text-right font-medium">{t('ad_fleet_earning')}</th>
                                                <th className="px-5 py-2 text-right font-medium">{t('ad_rider_earning')}</th>
                                                <th className="px-5 py-2 font-medium">{t('ad_deligo_to_fleet')}</th>
                                                <th className="px-5 py-2 font-medium">{t('ad_fleet_to_rider')}</th>
                                            </>
                                        )}
                                    </tr>
                                </thead>
                                <tbody>
                                    {group.orders.map((order) => {
                                        const earning = earningOf.get(order.orderId);
                                        const vat = Number(order.delivery?.vatAmount) || 0;
                                        const rate = order.payoutSummary?.fleet?.rate;
                                        const km = order.delivery?.distance;
                                        return (
                                            <tr key={order._id} className="border-t border-gray-50 align-top hover:bg-gray-50/60">
                                                <td className="px-5 py-2.5">
                                                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-gray-700">
                                                        {order.orderId || order._id}
                                                        {status === 'ALL' && <StatusPill s={order.orderStatus} />}
                                                    </div>
                                                    <div className="mt-0.5 text-xs text-gray-400">
                                                        {order.createdAt && formatDateTime(order.createdAt)}
                                                        {typeof km === 'number' && ` · ${deliveryDistance(order)}`}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-2.5 text-right tabular-nums text-gray-900">
                                                    {money(amountOf(order))}
                                                    {vat > 0 && (
                                                        <div className="text-xs text-gray-400">{t('ad_vat')} {money(vat)}</div>
                                                    )}
                                                </td>
                                                {showEarnings && (
                                                    <>
                                                        <td className="px-5 py-2.5 text-right tabular-nums text-gray-900">
                                                            {earning ? money(earning.amounts.fleetFee) : '—'}
                                                            {earning && typeof rate === 'number' && (
                                                                <div className="text-xs text-gray-400">{rate}%</div>
                                                            )}
                                                        </td>
                                                        <td className="px-5 py-2.5 text-right font-semibold tabular-nums text-[#DC3173]">
                                                            {earning ? money(earning.amounts.riderSlice) : '—'}
                                                        </td>
                                                        <td className="px-5 py-2.5">
                                                            {earning ? (
                                                                <PaymentStatus
                                                                    labels={FLEET_PAYOUT}
                                                                    status={earning.fleetPayout.status}
                                                                    paidAt={earning.fleetPayout.paidAt}
                                                                    reference={earning.fleetPayout.payoutId}
                                                                />
                                                            ) : '—'}
                                                        </td>
                                                        <td className="px-5 py-2.5">
                                                            {earning ? (
                                                                <PaymentStatus
                                                                    labels={RIDER_SETTLEMENT}
                                                                    status={earning.riderSettlement.status}
                                                                    paidAt={earning.riderSettlement.paidAt}
                                                                />
                                                            ) : '—'}
                                                        </td>
                                                    </>
                                                )}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr className="border-t border-gray-200 bg-gray-50 font-semibold">
                                        <td className="px-5 py-2.5 text-gray-700">{t('ad_rider_total')}</td>
                                        <td className="px-5 py-2.5 text-right tabular-nums text-gray-900" data-testid="ad-rider-total">
                                            {money(group.total)}
                                        </td>
                                        {showEarnings && (
                                            <>
                                                <td className="px-5 py-2.5 text-right tabular-nums text-gray-900">
                                                    {groupShares ? money(groupShares.fleet) : '—'}
                                                </td>
                                                <td className="px-5 py-2.5 text-right tabular-nums text-[#DC3173]">
                                                    {groupShares ? money(groupShares.rider) : '—'}
                                                </td>
                                                <td colSpan={2} />
                                            </>
                                        )}
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </section>
                    );
                })}

                {groups.length > 0 && (
                    <div
                        data-testid="ad-grand-total"
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gray-900 px-5 py-4 text-white shadow-sm"
                    >
                        <div>
                            <div className="font-semibold">{t('ad_grand_total')}</div>
                            <div className="text-xs text-gray-400">
                                {groups.filter((g) => g.key !== '__none__').length} {t('ad_riders')} · {orderCount(orders.length)} · {t('ad_amount_hint')}
                            </div>
                        </div>
                        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-right">
                            {grandShares && (
                                <>
                                    <div>
                                        <dt className="text-xs text-gray-400">{t('ad_fleet_earning')}</dt>
                                        <dd className="text-xl font-bold tabular-nums">{money(grandShares.fleet)}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-gray-400">{t('ad_rider_earning')}</dt>
                                        <dd className="text-xl font-bold tabular-nums">{money(grandShares.rider)}</dd>
                                    </div>
                                </>
                            )}
                            <div>
                                <dt className="text-xs text-gray-400">{t('ad_delivery_charge')}</dt>
                                <dd className="text-xl font-bold tabular-nums">{money(grandTotal)}</dd>
                            </div>
                        </dl>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AllDeliveries;
