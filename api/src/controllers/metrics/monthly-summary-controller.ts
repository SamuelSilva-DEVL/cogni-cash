import { Controller, Get, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { READ_ROLES } from "@/auth/account-member-role";
import { CurrentUser } from "@/auth/current-user-decorator";
import { JwtAuthGuard } from "@/auth/jwt-auth.guard";
import { type UserPayload } from "@/auth/jwt.strategy";
import { RequireRoles } from "@/auth/require-roles.decorator";
import { RolesGuard } from "@/auth/roles.guard";
import { AccountContextService } from "@/services/account-context.service";
import { GetMonthDataService } from "@/services/metrics/get-month-data";
import { getCurrentMonthDateRange, getPreviousMonthDateRange } from "@/utils/timezone-date";

const calculateMetric = (previous: number, current: number) => {
  if (previous === 0) return 0;
  return ((current - previous) / previous) * 100;
}

const metricLabel = (value: number) => {
  if (!Number.isFinite(value) || value === 0) return "";
  return `${value.toFixed(2)}% em relação ao mês anterior`;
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
  @ApiOperation({ summary: "Get monthly summary" })
  @RequireRoles(...READ_ROLES)
  @ApiResponse({ status: 200, description: "Monthly summary" })
  async gerMonthlySummary(@CurrentUser() user: UserPayload) {
    const account = await this.accountContext.resolve(user);
    const accountId = account.accountId;

    const [currentMonthData, previousMonthData] = await Promise.all([
      this.monthData.getMonthData(accountId, getCurrentMonthDateRange()),
      this.monthData.getMonthData(accountId, getPreviousMonthDateRange()),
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
        metrics: metricLabel(metricVariableExpenses),
      },
      fixedExpenses: {
        total: currentMonthData.totalFixedExpenses,
        percentage: metricFixedExpenses,
        metrics: metricLabel(metricFixedExpenses),
      },
      incomes: {
        total: currentMonthData.totalIncomes,
        percentage: metricIncomes,
        metrics: metricLabel(metricIncomes),
      },
      subscriptions: {
        total: currentMonthData.totalSubscriptions,
        percentage: metricSubscriptions,
        metrics: metricLabel(metricSubscriptions),
      },
      rest: {
        total: currentMonthData.totalRest,
        percentage: metricRest,
        metrics: metricLabel(metricRest),
      },
    }
  }
}
