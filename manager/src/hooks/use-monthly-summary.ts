import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/src/api/query-keys"
import { fetchMonthlySummary } from "@/src/api/services/finance"
import type { DashboardDateFilter } from "@/src/api/types"
import { useAuth } from "@/src/contexts/authContext"

export function useMonthlySummary(dates: DashboardDateFilter = {}) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.metrics.monthlySummary(dates),
    queryFn: () => fetchMonthlySummary(dates),
    enabled: !!access_token,
  })
}
