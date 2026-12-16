import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/src/api/query-keys"
import { fetchInstallmentChart } from "@/src/api/services/finance"
import { useAuth } from "@/src/contexts/authContext"

export function useInstallmentChart() {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.metrics.installments(),
    queryFn: fetchInstallmentChart,
    enabled: !!access_token,
  })
}
