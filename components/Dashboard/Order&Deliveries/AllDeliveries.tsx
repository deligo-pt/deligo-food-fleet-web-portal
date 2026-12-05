/* eslint-disable @typescript-eslint/no-explicit-any */

'use client'

/**
 * All Deliveries (5 Dec 2026): a status filter (Delivered by default), the
 * orders grouped by rider — Order Id, Customer Name, Amount, and the rider's
 * total under each — and the total of all riders at the end.
 *
 * Amount is the delivery charge the customer paid, VAT included
 * (`delivery.totalDeliveryCharge`), the same € the cards used to show.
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
import { deliveryFee } from '@/utils/deliveryStats';
import { motion } from 'framer-motion';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useTransition } from 'react';

type Status = 'DELIVERED' | 'ON_THE_WAY' | 'PENDING' | 'CANCELED' | 'ALL';

const money = (n: number) => `€${n.toFixed(2)}`;
const amountOf = (order: any) => Number(deliveryFee(order)) || 0;
const personName = (p: any) =>
    [p?.name?.firstName, p?.name?.lastName].filter((s) => s && String(s).trim()).join(' ').trim();

const AllDeliveries = ({ orders, status, failed }: { orders: any[]; status: Status; failed: boolean }) => {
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

            {(failed || groups.length === 0) && (
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 text-center">
                    <h1 className='text-xl font-semibold italic'>{t("no_results_found")}</h1>
                </div>
            )}

            <div className={`space-y-5 transition-opacity ${isPending ? 'opacity-50' : ''}`}>
                {groups.map((group) => (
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

                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-xs uppercase tracking-wide text-gray-400">
                                    <th className="px-5 py-2 font-medium">{t('order_id')}</th>
                                    <th className="px-5 py-2 font-medium">{t('ad_customer_name')}</th>
                                    <th className="px-5 py-2 text-right font-medium">{t('amount')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {group.orders.map((order) => (
                                    <tr key={order._id} className="border-t border-gray-50 hover:bg-gray-50/60">
                                        <td className="px-5 py-2 font-mono text-xs text-gray-700">
                                            <span className="mr-2">{order.orderId || order._id}</span>
                                            {status === 'ALL' && <StatusPill s={order.orderStatus} />}
                                        </td>
                                        <td className="px-5 py-2 text-gray-800">{personName(order.customerId) || '—'}</td>
                                        <td className="px-5 py-2 text-right tabular-nums text-gray-900">{money(amountOf(order))}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="border-t border-gray-200 bg-gray-50 font-semibold">
                                    <td className="px-5 py-2.5 text-gray-700" colSpan={2}>{t('ad_rider_total')}</td>
                                    <td className="px-5 py-2.5 text-right tabular-nums text-gray-900" data-testid="ad-rider-total">
                                        {money(group.total)}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </section>
                ))}

                {groups.length > 0 && (
                    <div
                        data-testid="ad-grand-total"
                        className="flex items-center justify-between rounded-2xl bg-gray-900 px-5 py-4 text-white shadow-sm"
                    >
                        <div>
                            <div className="font-semibold">{t('ad_grand_total')}</div>
                            <div className="text-xs text-gray-400">
                                {groups.filter((g) => g.key !== '__none__').length} {t('ad_riders')} · {orderCount(orders.length)} · {t('ad_amount_hint')}
                            </div>
                        </div>
                        <div className="text-xl font-bold tabular-nums">{money(grandTotal)}</div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AllDeliveries;
