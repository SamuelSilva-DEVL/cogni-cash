import { PrismaService } from "@/prisma/prisma.service";
import { EnsureRecurringTransactionsService } from "@/services/recurring/ensure-recurring-transactions.service";
import {
  buildInstallmentChart,
  listInstallmentChartYears,
  type InstallmentChartSource,
} from "@/utils/installment-chart";
import { getCurrentYearMonth, getMonthDateRange } from "@/utils/timezone-date";
import { Injectable } from "@nestjs/common";

@Injectable()
export class GetInstallmentChartService {
  constructor(
    private prisma: PrismaService,
    private recurring: EnsureRecurringTransactionsService,
  ) {}

  async execute(accountId: string, year?: number, now = new Date()) {
    const current = getCurrentYearMonth(now);
    const selectedYear = year ?? current.year;
    await this.recurring.ensureUpTo(accountId, selectedYear, 12);

    const yearStart = getMonthDateRange(1, selectedYear).periodStart;
    const yearEnd = getMonthDateRange(12, selectedYear).periodEnd;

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
      year: selectedYear,
      years: listInstallmentChartYears(
        bounds._min.installmentStartsAt,
        bounds._max.installmentEndsAt,
        current.year,
        selectedYear,
      ),
      months: buildInstallmentChart(sources, selectedYear),
    };
  }
}
