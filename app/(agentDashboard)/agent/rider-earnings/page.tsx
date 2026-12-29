import RiderEarnings from '@/components/Dashboard/Payments&Earnings/RiderEarnings';
import { getOrderEarnings } from '@/services/dashboard/order&deliveries/orderEarnings';
import { getFleetEarnings } from '@/services/dashboard/payments&earnings/payments.service';

/** What the fleet's riders earn, what can be paid now and what waits (29 Dec 2026). */
const RiderEarningsPage = async () => {
  const [earnings, orderEarnings] = await Promise.all([getFleetEarnings(), getOrderEarnings()]);

  return <RiderEarnings overview={earnings?.data?.overview} earnings={orderEarnings} />;
};

export default RiderEarningsPage;
