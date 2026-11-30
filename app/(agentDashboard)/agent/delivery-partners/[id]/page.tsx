import { DeliveryPartnerDetails } from "@/components/Dashboard/DeliveryPartner/DeliveryPartnerDetails.tsx/DeliveryPartnerDetails";
import { getDeliveryPartnerDetails } from "@/services/dashboard/deliveryPartner/deliveryPartner";
import { getDeliveryPartnerOrders } from "@/services/dashboard/order&deliveries/partnerOrders";

export default async function DeliveryPartnerDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; limit?: string }>;
}) {
  const { id } = await params;
  const partnerData = await getDeliveryPartnerDetails(id);

  const orderResult = await getDeliveryPartnerOrders(partnerData?._id, await searchParams);

  return (
    <div>
      <DeliveryPartnerDetails partner={partnerData} orderResult={orderResult} />
    </div>
  );
}
