import {
  Controller,
  Get,
  Query,
  UseGuards,
} from "@nestjs/common"
import { CurrentUser } from "@/auth/current-user-decorator"
import { type UserPayload } from "@/auth/jwt.strategy"
import { JwtAuthGuard } from "@/auth/jwt-auth.guard"
import { ZodValidationPipe } from "@/pipes/zod-validation-pipe"
import { PrismaService } from "@/prisma/prisma.service"
import { AccountContextService } from "@/services/account-context.service"
import { EnsureRecurringTransactionsService } from "@/services/recurring/ensure-recurring-transactions.service"
import {
  pageQuerySchema,
  paginationMeta,
  paginationRange,
  perPageQuerySchema,
} from "@/utils/pagination"
import { getCurrentYearMonth } from "@/utils/timezone-date"
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from "@nestjs/swagger"
import z from "zod"

const fetchTransactionQuerySchema = z.object({
  type: z.enum(["INCOME", "EXPENSE", "SUBSCRIPTION"]),
  page: pageQuerySchema,
  perPage: perPageQuerySchema,
})

type FetchTransactionQuerySchema = z.infer<typeof fetchTransactionQuerySchema>

const queryValidationPipe = new ZodValidationPipe(fetchTransactionQuerySchema)

@ApiTags("Transactions")
@ApiBearerAuth()
@Controller("/transactions")
@UseGuards(JwtAuthGuard)
export class FetchTransactionsByTypeController {
  constructor(
    private prisma: PrismaService,
    private accountContext: AccountContextService,
    private recurring: EnsureRecurringTransactionsService,
  ) {}

  @Get()
  @ApiOperation({ summary: "Buscar transações por tipo (INCOME, EXPENSE ou SUBSCRIPTION)" })
  @ApiQuery({
    name: "type",
    required: true,
    enum: ["INCOME", "EXPENSE", "SUBSCRIPTION"],
  })
  @ApiQuery({
    name: "page",
    required: false,
    type: Number,
    description: "Número da página (padrão: 1)",
  })
  @ApiQuery({
    name: "perPage",
    required: false,
    type: Number,
    description: "Quantidade por página (padrão: 10, máximo: 50)",
  })
  @ApiResponse({ status: 200, description: "Transações retornadas com sucesso" })
  @ApiResponse({ status: 401, description: "Não autenticado" })
  async fetchByType(
    @Query(queryValidationPipe) query: FetchTransactionQuerySchema,
    @CurrentUser() user: UserPayload,
  ) {
    const { type, page, perPage } = query
    const context = await this.accountContext.resolve(user)
    const current = getCurrentYearMonth()
    await this.recurring.ensureUpTo(
      context.accountId,
      current.year,
      current.month,
    )

    const where = {
      accountId: context.accountId,
      type,
    }

    const [total, transactions] = await this.prisma.$transaction([
      this.prisma.transaction.count({ where }),
      this.prisma.transaction.findMany({
        ...paginationRange(page, perPage),
        where,
        include: {
          category: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      }),
    ])

    return {
      transactions: transactions.map((txn) => ({
        id: txn.id,
        description: txn.description,
        amount: txn.amount.toString(),
        date: txn.date.toISOString(),
        type: txn.type,
        expenseKind: txn.expenseKind,
        recurrence: txn.recurrence,
        categoryName: txn.category?.name || null,
        source: txn.source,
        installmentStartsAt: txn.installmentStartsAt?.toISOString() ?? null,
        installmentEndsAt: txn.installmentEndsAt?.toISOString() ?? null,
        installmentAmount: txn.installmentAmount?.toString() ?? null,
        createdAt: txn.createdAt.toISOString(),
      })),
      ...paginationMeta(page, perPage, total, transactions.length),
    }
  }
}
