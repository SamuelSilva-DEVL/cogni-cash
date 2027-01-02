import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/src/api/query-keys"
import { fetchInstallmentChart } from "@/src/api/services/finance"
import type { DashboardDateFilter } from "@/src/api/types"
import { useAuth } from "@/src/contexts/authContext"

export function useInstallmentChart(
  year: number,
  dates: DashboardDateFilter = {},
) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.metrics.installments(year, dates),
    queryFn: () => fetchInstallmentChart(year, dates),
    enabled: !!access_token,
  })
}
