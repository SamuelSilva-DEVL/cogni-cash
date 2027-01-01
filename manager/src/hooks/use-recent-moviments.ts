import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/src/api/query-keys"
import { fetchRecentMoviments } from "@/src/api/services/finance"
import { useAuth } from "@/src/contexts/authContext"

export function useRecentMoviments(page = 1, perPage = 10) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.metrics.recentMoviments(page, perPage),
    placeholderData: keepPreviousData,
    queryFn: () => fetchRecentMoviments(page, perPage),
    enabled: !!access_token,
  })
}
