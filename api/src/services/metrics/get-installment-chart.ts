import { PrismaService } from "@/prisma/prisma.service";
import { EnsureRecurringTransactionsService } from "@/services/recurring/ensure-recurring-transactions.service";
import {
  buildInstallmentChart,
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

  async execute(accountId: string, now = new Date()) {
    const { year, month } = getCurrentYearMonth(now);
    await this.recurring.ensureUpTo(accountId, year, month);

    const yearStart = getMonthDateRange(1, year).periodStart;
    const yearEnd = getMonthDateRange(12, year).periodEnd;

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

    return {
      year,
      months: buildInstallmentChart(sources, year),
    };
  }
}
