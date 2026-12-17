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
import { Prisma } from "@/generated/prisma/client"
import { PrismaService } from "@/prisma/prisma.service"
import { AccountContextService } from "@/services/account-context.service"
import { EnsureRecurringTransactionsService } from "@/services/recurring/ensure-recurring-transactions.service"
import {
  pageQuerySchema,
  paginationMeta,
  paginationRange,
  perPageQuerySchema,
} from "@/utils/pagination"
import {
  optionalQueryAmountSchema,
  optionalQueryDateSchema,
  optionalQueryEnum,
  optionalQueryTextSchema,
  toDayEnd,
  toDayStart,
} from "@/utils/query-filters"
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
  search: optionalQueryTextSchema,
  categoryName: optionalQueryTextSchema,
  expenseKind: optionalQueryEnum(["FIXED", "VARIABLE", "INSTALLMENT"]),
  recurrence: optionalQueryEnum(["ONCE", "MONTHLY"]),
  dateFrom: optionalQueryDateSchema,
  dateTo: optionalQueryDateSchema,
  amountMin: optionalQueryAmountSchema,
  amountMax: optionalQueryAmountSchema,
})

type FetchTransactionQuerySchema = z.infer<typeof fetchTransactionQuerySchema>

function buildTransactionFilters(
  query: FetchTransactionQuerySchema,
): Prisma.TransactionWhereInput[] {
  const filters: Prisma.TransactionWhereInput[] = []

  if (query.search) {
    if (query.type === "INCOME") {
      filters.push({
        OR: [
          { source: { contains: query.search, mode: "insensitive" } },
          {
            AND: [
              { OR: [{ source: null }, { source: "" }] },
              { description: { contains: query.search, mode: "insensitive" } },
            ],
          },
        ],
      })
    } else {
      filters.push({
        description: { contains: query.search, mode: "insensitive" },
      })
    }
  }

  if (query.categoryName) {
    const byName: Prisma.TransactionWhereInput = {
      category: {
        name: { equals: query.categoryName, mode: "insensitive" },
      },
    }

    filters.push(
      query.categoryName.toLowerCase() === "outros"
        ? { OR: [byName, { categoryId: null }] }
        : byName,
    )
  }

  if (query.expenseKind) {
    filters.push({ expenseKind: query.expenseKind })
  }

  if (query.recurrence) {
    filters.push({ recurrence: query.recurrence })
  }

  if (query.dateFrom || query.dateTo) {
    filters.push({
      date: {
        ...(query.dateFrom ? { gte: toDayStart(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: toDayEnd(query.dateTo) } : {}),
      },
    })
  }

  if (query.amountMin != null || query.amountMax != null) {
    filters.push({
      amount: {
        ...(query.amountMin != null ? { gte: query.amountMin } : {}),
        ...(query.amountMax != null ? { lte: query.amountMax } : {}),
      },
    })
  }

  return filters
}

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
    description: "Quantidade por página (padrão: 10, máximo: 100)",
  })
  @ApiQuery({
    name: "search",
    required: false,
    type: String,
    description:
      "Trecho da descrição. Em receitas, busca a origem (source) e, se ela estiver vazia, a descrição.",
  })
  @ApiQuery({
    name: "categoryName",
    required: false,
    type: String,
    description: "Nome exato da categoria. 'Outros' também inclui transações sem categoria.",
  })
  @ApiQuery({
    name: "expenseKind",
    required: false,
    enum: ["FIXED", "VARIABLE", "INSTALLMENT"],
    description: "Tipo da despesa",
  })
  @ApiQuery({
    name: "recurrence",
    required: false,
    enum: ["ONCE", "MONTHLY"],
    description: "Recorrência da receita",
  })
  @ApiQuery({
    name: "dateFrom",
    required: false,
    type: String,
    description: "Data inicial (YYYY-MM-DD), inclusiva, no fuso America/Sao_Paulo",
  })
  @ApiQuery({
    name: "dateTo",
    required: false,
    type: String,
    description: "Data final (YYYY-MM-DD), inclusiva, no fuso America/Sao_Paulo",
  })
  @ApiQuery({
    name: "amountMin",
    required: false,
    type: Number,
    description: "Valor mínimo, inclusivo",
  })
  @ApiQuery({
    name: "amountMax",
    required: false,
    type: Number,
    description: "Valor máximo, inclusivo",
  })
  @ApiResponse({ status: 200, description: "Transações retornadas com sucesso" })
  @ApiResponse({ status: 400, description: "Parâmetros de filtro inválidos" })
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

    const where: Prisma.TransactionWhereInput = {
      accountId: context.accountId,
      type,
    }
    const filters = buildTransactionFilters(query)
    if (filters.length > 0) {
      where.AND = filters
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
