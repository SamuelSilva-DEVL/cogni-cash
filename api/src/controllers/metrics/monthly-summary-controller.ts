import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import z from "zod";
import { READ_ROLES } from "@/auth/account-member-role";
import { CurrentUser } from "@/auth/current-user-decorator";
import { JwtAuthGuard } from "@/auth/jwt-auth.guard";
import { type UserPayload } from "@/auth/jwt.strategy";
import { RequireRoles } from "@/auth/require-roles.decorator";
import { RolesGuard } from "@/auth/roles.guard";
import { ZodValidationPipe } from "@/pipes/zod-validation-pipe";
import { AccountContextService } from "@/services/account-context.service";
import { GetMonthDataService } from "@/services/metrics/get-month-data";
import {
  previousEquivalentRange,
  resolveDashboardDateRange,
} from "@/utils/dashboard-date-range";
import { optionalQueryDateSchema } from "@/utils/query-filters";
import {
  getCurrentMonthDateRange,
  getPreviousMonthDateRange,
} from "@/utils/timezone-date";

const querySchema = z.object({
  dateFrom: optionalQueryDateSchema,
  dateTo: optionalQueryDateSchema,
});

type QuerySchema = z.infer<typeof querySchema>;

const queryValidationPipe = new ZodValidationPipe(querySchema);

const calculateMetric = (previous: number, current: number) => {
  if (previous === 0) return 0;
  return ((current - previous) / previous) * 100;
}

const metricLabel = (value: number, comparison: string) => {
  if (!Number.isFinite(value) || value === 0) return "";
  return `${value.toFixed(2)}% em relação ${comparison}`;
}

@ApiTags("Metrics")
@ApiBearerAuth()
@Controller("/metrics")
@UseGuards(JwtAuthGuard, RolesGuard)
export class MonthlySummaryController {
  constructor(
    private accountContext: AccountContextService,
    private monthData: GetMonthDataService,
  ) {}

  @Get("/monthly-summary")
  @ApiOperation({
    summary: "Get monthly summary",
    description:
      "Sem dateFrom/dateTo, usa o mês corrente. Com filtro, soma o intervalo informado e compara com o período anterior de mesma duração.",
  })
  @RequireRoles(...READ_ROLES)
  @ApiQuery({ name: "dateFrom", required: false, example: "2026-12-01" })
  @ApiQuery({ name: "dateTo", required: false, example: "2026-12-31" })
  @ApiResponse({ status: 200, description: "Monthly summary" })
  @ApiResponse({ status: 400, description: "Datas inválidas" })
  async gerMonthlySummary(
    @CurrentUser() user: UserPayload,
    @Query(queryValidationPipe) query: QuerySchema,
  ) {
    const account = await this.accountContext.resolve(user);
    const accountId = account.accountId;
    const hasDateFilter = Boolean(query.dateFrom || query.dateTo);
    const currentRange = hasDateFilter
      ? resolveDashboardDateRange(query.dateFrom, query.dateTo)
      : getCurrentMonthDateRange();
    const previousRange = hasDateFilter
      ? previousEquivalentRange(resolveDashboardDateRange(query.dateFrom, query.dateTo))
      : getPreviousMonthDateRange();
    const comparison = hasDateFilter
      ? "ao período anterior"
      : "ao mês anterior";

    const [currentMonthData, previousMonthData] = await Promise.all([
      this.monthData.getMonthData(accountId, currentRange),
      this.monthData.getMonthData(accountId, previousRange),
    ]);

    const metricVariableExpenses = calculateMetric(
      previousMonthData.totalVariableExpenses,
      currentMonthData.totalVariableExpenses,
    );
    const metricFixedExpenses = calculateMetric(
      previousMonthData.totalFixedExpenses,
      currentMonthData.totalFixedExpenses,
    );
    const metricIncomes = calculateMetric(
      previousMonthData.totalIncomes,
      currentMonthData.totalIncomes,
    );
    const metricSubscriptions = calculateMetric(
      previousMonthData.totalSubscriptions,
      currentMonthData.totalSubscriptions,
    );
    const metricRest = calculateMetric(
      previousMonthData.totalRest,
      currentMonthData.totalRest,
    );

    return {
      variableExpenses: {
        total: currentMonthData.totalVariableExpenses,
        percentage: metricVariableExpenses,
        metrics: metricLabel(metricVariableExpenses, comparison),
      },
      fixedExpenses: {
        total: currentMonthData.totalFixedExpenses,
        percentage: metricFixedExpenses,
        metrics: metricLabel(metricFixedExpenses, comparison),
      },
      incomes: {
        total: currentMonthData.totalIncomes,
        percentage: metricIncomes,
        metrics: metricLabel(metricIncomes, comparison),
      },
      subscriptions: {
        total: currentMonthData.totalSubscriptions,
        percentage: metricSubscriptions,
        metrics: metricLabel(metricSubscriptions, comparison),
      },
      rest: {
        total: currentMonthData.totalRest,
        percentage: metricRest,
        metrics: metricLabel(metricRest, comparison),
      },
    }
  }
}
