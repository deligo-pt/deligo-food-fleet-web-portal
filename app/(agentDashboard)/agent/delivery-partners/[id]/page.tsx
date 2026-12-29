import { DeliveryPartnerDetails } from "@/components/Dashboard/DeliveryPartner/DeliveryPartnerDetails.tsx/DeliveryPartnerDetails";
import { getDeliveryPartnerDetails } from "@/services/dashboard/deliveryPartner/deliveryPartner";
import { getOrdersInPayout } from "@/services/dashboard/deliveryPartner/readyToPay";
import { getDeliveryPartnerOrders, type TPartnerOrdersQuery } from "@/services/dashboard/order&deliveries/partnerOrders";

export default async function DeliveryPartnerDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<TPartnerOrdersQuery>;
}) {
  const { id } = await params;
  const partnerData = await getDeliveryPartnerDetails(id);

  const [orderResult, inPayout] = await Promise.all([
    getDeliveryPartnerOrders(partnerData?._id, await searchParams),
    getOrdersInPayout(),
  ]);

  return (
    <div>
      <DeliveryPartnerDetails partner={partnerData} orderResult={orderResult} inPayout={inPayout} />
    </div>
  );
}
