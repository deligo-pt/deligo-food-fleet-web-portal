import DeliveryPartnerPayouts from "@/components/Dashboard/DeliveryPartner/DeliveryPartnerPayouts/DeliveryPartnerPayouts";
import { getDeliveryPartnerPayouts, getDeliveryPartners } from "@/services/dashboard/deliveryPartner/deliveryPartner";
import { getReadyToPay } from "@/services/dashboard/deliveryPartner/readyToPay";
import { TDeliveryPartner } from "@/types/delivery-partner.type";
import { queryStringFormatter } from "@/utils/formatter";

type IProps = {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
};

const DeliveryPartnerPayoutsPage = async ({ searchParams }: IProps) => {
    const params = await searchParams;
    const queryString = queryStringFormatter(params);
    const [payoutsData, deliveryPartners, ready] = await Promise.all([
        getDeliveryPartnerPayouts(queryString),
        getDeliveryPartners(),
        getReadyToPay(),
    ]);

    return (
        <div>
            <DeliveryPartnerPayouts ready={ready} partners={deliveryPartners?.data as TDeliveryPartner[]} payouts={{ data: payoutsData.data ?? [], meta: payoutsData?.meta }} />
        </div>
    );
};

export default DeliveryPartnerPayoutsPage;