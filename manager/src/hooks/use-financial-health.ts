import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/src/api/query-keys"
import { fetchFinancialHealth } from "@/src/api/services/finance"
import { useAuth } from "@/src/contexts/authContext"

export function useFinancialHealth(period?: string, enabled = true) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.metrics.financialHealth(period),
    queryFn: () => fetchFinancialHealth(period),
    enabled: enabled && !!access_token,
  })
}
