import { READ_ROLES } from "@/auth/account-member-role";
import { CurrentUser } from "@/auth/current-user-decorator";
import { JwtAuthGuard } from "@/auth/jwt-auth.guard";
import { type UserPayload } from "@/auth/jwt.strategy";
import { RequireRoles } from "@/auth/require-roles.decorator";
import { RolesGuard } from "@/auth/roles.guard";
import { ZodValidationPipe } from "@/pipes/zod-validation-pipe";
import { PrismaService } from "@/prisma/prisma.service";
import { AccountContextService } from "@/services/account-context.service";
import { EnsureRecurringTransactionsService } from "@/services/recurring/ensure-recurring-transactions.service";
import {
  pageQuerySchema,
  paginationMeta,
  paginationRange,
  perPageQuerySchema,
} from "@/utils/pagination";
import { getCurrentYearMonth } from "@/utils/timezone-date";
import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import z from "zod";

const querySchema = z.object({
  page: pageQuerySchema,
  perPage: perPageQuerySchema,
});

type QuerySchema = z.infer<typeof querySchema>;

const queryValidationPipe = new ZodValidationPipe(querySchema);

@ApiTags("Metrics")
@ApiBearerAuth()
@Controller("/metrics")
@UseGuards(JwtAuthGuard, RolesGuard)
export class RecentMovimentsController {
  constructor(
    private accountContext: AccountContextService,
    private prisma: PrismaService,
    private recurring: EnsureRecurringTransactionsService,
  ) {}

  @Get("/recent-moviments")
  @RequireRoles(...READ_ROLES)
  @ApiOperation({
    summary: "Movimentações recentes",
    description:
      "Lista paginada das movimentações da conta, da mais recente para a mais antiga, com o membro que cadastrou.",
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
  @ApiResponse({
    status: 200,
    description: "Movimentações recentes retornadas com sucesso",
  })
  @ApiResponse({ status: 401, description: "Não autenticado" })
  @ApiResponse({ status: 400, description: "Parâmetros de paginação inválidos" })
  async handle(
    @CurrentUser() user: UserPayload,
    @Query(queryValidationPipe) query: QuerySchema,
  ) {
    const { page, perPage } = query;
    const account = await this.accountContext.resolve(user);
    const current = getCurrentYearMonth();
    await this.recurring.ensureUpTo(
      account.accountId,
      current.year,
      current.month,
    );

    const where = {
      accountId: account.accountId,
    };

    const [total, transactions] = await this.prisma.$transaction([
      this.prisma.transaction.count({ where }),
      this.prisma.transaction.findMany({
        ...paginationRange(page, perPage),
        where,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        include: {
          creator: {
            select: {
              name: true,
            },
          },
        },
      }),
    ]);

    return {
      recentMoviments: transactions.map((transaction) => ({
        id: transaction.id,
        description: transaction.description,
        amount: transaction.amount.toString(),
        date: transaction.date.toISOString(),
        type: transaction.type,
        expenseKind: transaction.expenseKind,
        createdByName: transaction.creator.name,
      })),
      ...paginationMeta(page, perPage, total, transactions.length),
    };
  }
}
