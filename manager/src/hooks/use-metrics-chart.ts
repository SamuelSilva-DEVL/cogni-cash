import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/src/api/query-keys"
import { fetchMetricsChart } from "@/src/api/services/finance"
import type { MetricsChartRange } from "@/src/api/types"
import { useAuth } from "@/src/contexts/authContext"

export function useMetricsChart(range: MetricsChartRange) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.metrics.chart(range),
    queryFn: () => fetchMetricsChart(range),
    enabled: !!access_token,
  })
}
