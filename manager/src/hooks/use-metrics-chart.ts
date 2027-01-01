import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/src/api/query-keys"
import { fetchMetricsChart } from "@/src/api/services/finance"
import type { DashboardDateFilter, MetricsChartRange } from "@/src/api/types"
import { useAuth } from "@/src/contexts/authContext"

export function useMetricsChart(
  range: MetricsChartRange,
  dates: DashboardDateFilter = {},
) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.metrics.chart(range, dates),
    queryFn: () => fetchMetricsChart(range, dates),
    enabled: !!access_token,
  })
}
