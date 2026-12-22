import ShowStats from './show-stats';
import Chart from './bar-chart';
import Select from 'react-select';
import LinkStats from './link-stats';
import useCurrentUser from '@/hooks/useCurrentUser';
import useAnalytics from '@/hooks/useAnalytics';
import { useState } from 'react';
import { LocationStats } from './location-stats';
import { DeviceStats } from './device-stats';
import { ReferrerStats } from './referrer-stats';
import useLocationAnalytics from '@/hooks/useLocationAnalytics';
import useDeviceAnalytics from '@/hooks/useDeviceAnalytics';
import useReferrerAnalytics from '@/hooks/useReferrerAnalytics';

export function AnalyticsDashboard() {
  const options = [
    { value: 'last_hour', label: 'Last hour' },
    { value: 'last_24_hours', label: 'Last 24 hours' },
    { value: 'last_7_days', label: 'Last 7 days' },
    { value: 'last_30_days', label: 'Last 30 days' },
  ];

  const { data: currentUser } = useCurrentUser();
  const [period, setPeriod] = useState(() =>
    options.find(({ value }) => value === 'last_30_days')
  );
  const filter = period.value;

  const { data: visitAnalytics } = useAnalytics(filter, currentUser?.handle);
  const { data: locationAnalytics, isError: locationError } =
    useLocationAnalytics(filter, currentUser?.handle);
  const { data: deviceAnalytics } = useDeviceAnalytics(
    filter,
    currentUser?.handle
  );
  const { data: referrerAnalytics } = useReferrerAnalytics(
    filter,
    currentUser?.handle
  );

  return (
    <>
      <div className="flex w-full items-center justify-between">
        <h3 className="text-xl font-semibold">Analytics</h3>
        <Select
          onChange={setPeriod}
          className="w-[170px]"
          value={period}
          options={options}
        />
      </div>
      <Chart analytics={visitAnalytics} />
      <LocationStats
        key={filter}
        analytics={locationAnalytics}
        isError={locationError}
      />
      <LinkStats filter={filter} />
      <ShowStats key={filter} filter={filter} periodLabel={period.label} />
      <DeviceStats analytics={deviceAnalytics} />
      <ReferrerStats analytics={referrerAnalytics} />
    </>
  );
}
