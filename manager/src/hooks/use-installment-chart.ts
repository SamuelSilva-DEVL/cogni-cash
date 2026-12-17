import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/src/api/query-keys"
import { fetchInstallmentChart } from "@/src/api/services/finance"
import { useAuth } from "@/src/contexts/authContext"

export function useInstallmentChart(year: number) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.metrics.installments(year),
    queryFn: () => fetchInstallmentChart(year),
    enabled: !!access_token,
  })
}
