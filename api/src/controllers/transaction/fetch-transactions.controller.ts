import { CurrentUser } from "@/auth/current-user-decorator";
import { JwtAuthGuard } from "@/auth/jwt-auth.guard";
import type { UserPayload } from "@/auth/jwt.strategy";
import { ZodValidationPipe } from "@/pipes/zod-validation-pipe";
import { Prisma } from "@/generated/prisma/client";
import { PrismaService } from "@/prisma/prisma.service";
import { resolveDashboardDateRange } from "@/utils/dashboard-date-range";
import { optionalQueryDateSchema } from "@/utils/query-filters";
import {
  endOfDaySaoPaulo,
  formatIsoDate,
  getChartBucketBounds,
  startOfDaySaoPaulo,
  type ChartRange,
} from "@/utils/timezone-date";
import { Body, Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import z from "zod";
import { Decimal } from "@prisma/client/runtime/client";

const chartRanges = ["DAY", "WEEK", "MONTH"] as const;

const fetchTransactionQuerySchema = z.object({
  range: z.preprocess(
    (value) => (typeof value === "string" ? value.toUpperCase() : value),
    z.enum(chartRanges).optional(),
  ),
  dateFrom: optionalQueryDateSchema,
  dateTo: optionalQueryDateSchema,
});

type FetchTransactionQuerySchema = z.infer<typeof fetchTransactionQuerySchema>;

const queryValidationPipe = new ZodValidationPipe(fetchTransactionQuerySchema);

function isChartRange(value: string | undefined): value is ChartRange {
  return value === "DAY" || value === "WEEK" || value === "MONTH";
}

@ApiTags("Transactions")
@ApiBearerAuth()
@Controller("/transactions/metrics-chart")
@UseGuards(JwtAuthGuard)
export class FetchTransactionsController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @ApiOperation({
    summary: "Fetch variable expense metrics for chart",
  })
  @ApiQuery({
    name: "range",
    required: false,
    enum: chartRanges,
  })
  @ApiQuery({ name: "dateFrom", required: false, example: "2026-12-01" })
  @ApiQuery({ name: "dateTo", required: false, example: "2026-12-31" })
  async fetchMetricsTransactionsForChart(
    @CurrentUser() user: UserPayload,
    @Query(queryValidationPipe) query: FetchTransactionQuerySchema,
    @Body() body: { range?: unknown },
  ) {
    const rangeFromBody =
      typeof body?.range === "string" ? body.range.toUpperCase() : undefined;
    const range: ChartRange = isChartRange(query.range)
      ? query.range
      : isChartRange(rangeFromBody)
        ? rangeFromBody
        : "WEEK";

    const hasDateFilter = Boolean(query.dateFrom || query.dateTo);
    const customRange = hasDateFilter
      ? resolveDashboardDateRange(query.dateFrom, query.dateTo)
      : null;
    const bounds = getChartBucketBounds(
      range,
      new Date(),
      customRange
        ? { from: customRange.from, through: customRange.through }
        : undefined,
    );
    const startDate = startOfDaySaoPaulo(
      bounds.from.year,
      bounds.from.month,
      bounds.from.day,
    );
    const endDate = endOfDaySaoPaulo(
      bounds.through.year,
      bounds.through.month,
      bounds.through.day,
    );

    const step =
      range === "MONTH"
        ? Prisma.sql`interval '1 month'`
        : range === "WEEK"
          ? Prisma.sql`interval '1 week'`
          : Prisma.sql`interval '1 day'`;

    const trunc =
      range === "MONTH"
        ? Prisma.sql`'month'`
        : range === "WEEK"
          ? Prisma.sql`'week'`
          : Prisma.sql`'day'`;

    const periodo =
      range === "MONTH"
        ? Prisma.sql`
            (ARRAY[
              'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
              'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
            ])[EXTRACT(MONTH FROM buckets.bucket)::int]
          `
        : range === "WEEK"
          ? Prisma.sql`
              to_char(GREATEST(buckets.bucket, ${formatIsoDate(bounds.from)}::date), 'DD/MM')
              || ' - ' ||
              to_char(
                LEAST(buckets.bucket + interval '6 days', ${formatIsoDate(bounds.through)}::date),
                'DD/MM'
              )
            `
          : Prisma.sql`to_char(buckets.bucket, 'DD/MM')`;

    const localDate = Prisma.sql`
      (
        ("date" AT TIME ZONE 'America/Sao_Paulo')
        AT TIME ZONE 'America/Sao_Paulo'
      )
    `;

    const transactionsRange = await this.prisma.$queryRaw<
      { periodo: string; total: Decimal }[]
    >`
      WITH buckets AS (
        SELECT gs::date AS bucket
        FROM generate_series(
          ${formatIsoDate(bounds.start)}::timestamp,
          ${formatIsoDate(bounds.end)}::timestamp,
          ${step}
        ) AS gs
      ),
      spent AS (
        SELECT
          date_trunc(${trunc}, ${localDate})::date AS bucket,
          SUM(amount) AS total
        FROM "transactions"
        WHERE "date" >= ${startDate} AND "date" <= ${endDate}
        AND "account_id" = ${user.accountId}
        AND "type" = 'EXPENSE'::"transactionType"
        AND "expense_kind" = 'VARIABLE'::"expenseKind"
        GROUP BY 1
      )
      SELECT
        ${periodo} AS periodo,
        COALESCE(ROUND(spent.total, 2), 0) AS total
      FROM buckets
      LEFT JOIN spent ON spent.bucket = buckets.bucket
      ORDER BY buckets.bucket
    `;

    return {
      transactions: transactionsRange.map((row) => ({
        periodo: row.periodo,
        total: Number(row.total),
      })),
    };
  }
}
