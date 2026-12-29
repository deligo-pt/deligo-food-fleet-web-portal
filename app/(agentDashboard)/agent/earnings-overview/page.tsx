import EarningsOverview from '@/components/Dashboard/Payments&Earnings/EarningsOverview';
import { getFleetEarnings } from '@/services/dashboard/payments&earnings/payments.service';
import { queryStringFormatter } from '@/utils/formatter';

interface IProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

const EarningsOverviewPage = async ({ searchParams }: IProps) => {
  // `lang` is the panel's language, not a filter for the API.
  const { lang: _lang, ...filters } = await searchParams;
  void _lang;
  const earnings = await getFleetEarnings(queryStringFormatter(filters));

  return (
    <div>
      <EarningsOverview earnings={earnings?.data} />
    </div>
  );
};

export default EarningsOverviewPage;