import { PrismaService } from "@/prisma/prisma.service";
import { EnsureRecurringTransactionsService } from "@/services/recurring/ensure-recurring-transactions.service";
import {
  buildInstallmentChart,
  buildInstallmentChartForMonths,
  listInstallmentChartYears,
  monthsBetween,
  type InstallmentChartSource,
} from "@/utils/installment-chart";
import { resolveDashboardDateRange } from "@/utils/dashboard-date-range";
import { getCurrentYearMonth, getMonthDateRange } from "@/utils/timezone-date";
import { Injectable } from "@nestjs/common";

@Injectable()
export class GetInstallmentChartService {
  constructor(
    private prisma: PrismaService,
    private recurring: EnsureRecurringTransactionsService,
  ) {}

  async execute(
    accountId: string,
    year?: number,
    now = new Date(),
    dates?: { dateFrom?: string; dateTo?: string },
  ) {
    const current = getCurrentYearMonth(now);
    const hasDateFilter = Boolean(dates?.dateFrom || dates?.dateTo);
    const selectedYear = year ?? current.year;
    const range = hasDateFilter
      ? resolveDashboardDateRange(dates?.dateFrom, dates?.dateTo, now)
      : null;
    const selectedMonths = range
      ? monthsBetween(range.from, range.through)
      : null;
    const ensureYear = range ? range.through.year : selectedYear;
    const ensureMonth = range ? range.through.month : 12;
    await this.recurring.ensureUpTo(accountId, ensureYear, ensureMonth);

    const yearStart = range
      ? getMonthDateRange(range.from.month, range.from.year).periodStart
      : getMonthDateRange(1, selectedYear).periodStart;
    const yearEnd = range
      ? getMonthDateRange(range.through.month, range.through.year).periodEnd
      : getMonthDateRange(12, selectedYear).periodEnd;

    const transactions = await this.prisma.transaction.findMany({
      where: {
        accountId,
        type: "EXPENSE",
        expenseKind: "INSTALLMENT",
        installmentAmount: { not: null },
        installmentStartsAt: { lte: yearEnd },
        installmentEndsAt: { gte: yearStart },
      },
      select: {
        seriesId: true,
        description: true,
        installmentStartsAt: true,
        installmentEndsAt: true,
        installmentAmount: true,
        periodYear: true,
        periodMonth: true,
      },
    });

    const sources = transactions.flatMap((transaction) => {
      if (
        transaction.installmentStartsAt == null ||
        transaction.installmentEndsAt == null ||
        transaction.installmentAmount == null
      ) {
        return [];
      }

      const source: InstallmentChartSource = {
        seriesId: transaction.seriesId,
        description: transaction.description,
        installmentStartsAt: transaction.installmentStartsAt,
        installmentEndsAt: transaction.installmentEndsAt,
        installmentAmount: Number(transaction.installmentAmount),
        periodYear: transaction.periodYear,
        periodMonth: transaction.periodMonth,
      };

      return [source];
    });

    const bounds = await this.prisma.transaction.aggregate({
      where: {
        accountId,
        type: "EXPENSE",
        expenseKind: "INSTALLMENT",
        installmentStartsAt: { not: null },
        installmentEndsAt: { not: null },
      },
      _min: { installmentStartsAt: true },
      _max: { installmentEndsAt: true },
    });

    return {
      year: range ? range.from.year : selectedYear,
      years: listInstallmentChartYears(
        bounds._min.installmentStartsAt,
        bounds._max.installmentEndsAt,
        current.year,
        range ? range.from.year : selectedYear,
      ),
      months: selectedMonths
        ? buildInstallmentChartForMonths(sources, selectedMonths)
        : buildInstallmentChart(sources, selectedYear),
    };
  }
}
