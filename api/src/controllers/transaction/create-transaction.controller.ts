import { randomUUID } from "node:crypto"
import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UseGuards,
  HttpCode,
} from "@nestjs/common"
import { CurrentUser } from "@/auth/current-user-decorator"
import { JwtAuthGuard } from "@/auth/jwt-auth.guard"
import { RolesGuard } from "@/auth/roles.guard"
import { RequireRoles } from "@/auth/require-roles.decorator"
import { WRITE_FINANCE_ROLES } from "@/auth/account-member-role"
import { type UserPayload } from "@/auth/jwt.strategy"
import { ZodValidationPipe } from "@/pipes/zod-validation-pipe"
import { PrismaService } from "@/prisma/prisma.service"
import { AccountContextService } from "@/services/account-context.service"
import { CreateMovimentDataService } from "@/services/metrics/creat-moviment-data"
import { calculateInstallmentAmount } from "@/utils/installment"
import { calendarDateInSaoPaulo } from "@/utils/timezone-date"
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
} from "@nestjs/swagger"
import z from "zod"

const createTransactionBodySchema = z
  .object({
    description: z.string().min(1, "Descrição é obrigatória"),
    amount: z.number().positive("Valor deve ser positivo"),
    date: z.string().datetime("Data deve estar no formato ISO 8601"),
    type: z.enum(["INCOME", "EXPENSE", "SUBSCRIPTION"]),
    expenseKind: z.enum(["FIXED", "VARIABLE", "INSTALLMENT"]).optional(),
    recurrence: z.enum(["ONCE", "MONTHLY"]).optional(),
    categoryName: z.string().optional(),
    source: z.string().optional(),
    installmentStartsAt: z
      .string()
      .datetime("Data inicial deve estar no formato ISO 8601")
      .optional(),
    installmentEndsAt: z
      .string()
      .datetime("Data final deve estar no formato ISO 8601")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type !== "EXPENSE" || data.expenseKind !== "INSTALLMENT") {
      return
    }

    if (!data.installmentStartsAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Data inicial do parcelamento é obrigatória",
        path: ["installmentStartsAt"],
      })
    }

    if (!data.installmentEndsAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Data final do parcelamento é obrigatória",
        path: ["installmentEndsAt"],
      })
    }
  })

type CreateTransactionBodySchema = z.infer<typeof createTransactionBodySchema>

const bodyValidationPipe = new ZodValidationPipe(createTransactionBodySchema)

@ApiTags("Transactions")
@ApiBearerAuth()
@Controller("/transactions")
@UseGuards(JwtAuthGuard, RolesGuard)
export class CreateTransactionController {
  constructor(
    private prisma: PrismaService,
    private accountContext: AccountContextService,
    private createMovimentData: CreateMovimentDataService,
  ) {}

  @Post()
  @RequireRoles(...WRITE_FINANCE_ROLES)
  @HttpCode(201)
  @ApiOperation({ summary: "Criar nova transação" })
  @ApiBody({
    schema: {
      example: {
        description: "Salário do mês",
        amount: 5000,
        date: "2026-03-29T10:00:00Z",
        type: "INCOME",
        recurrence: "MONTHLY",
        categoryName: "Salário",
        source: "Trabalho",
      },
    },
  })
  @ApiResponse({ status: 201, description: "Transação criada com sucesso" })
  @ApiResponse({ status: 401, description: "Não autenticado" })
  @ApiResponse({ status: 403, description: "Sem permissão" })
  async create(
    @Body(bodyValidationPipe) body: CreateTransactionBodySchema,
    @CurrentUser() user: UserPayload,
  ) {
    const {
      description,
      amount,
      date,
      type,
      expenseKind,
      recurrence,
      source,
      installmentStartsAt,
      installmentEndsAt,
    } = body
    const categoryName = type === "SUBSCRIPTION" ? "Assinatura" : body.categoryName
    const context = await this.accountContext.resolve(user)

    let categoryId: string | null = null

    if (categoryName) {
      let category = await this.prisma.category.findFirst({
        where: {
          name: categoryName,
          accountId: context.accountId,
        },
      })

      if (!category) {
        category = await this.prisma.category.create({
          data: {
            name: categoryName,
            accountId: context.accountId,
          },
        })
      }

      categoryId = category.id
    }

    const isInstallment = type === "EXPENSE" && expenseKind === "INSTALLMENT"
    let resolvedStartsAt: Date | null = null
    let resolvedEndsAt: Date | null = null
    let installmentAmount: number | null = null
    const transactionDate = new Date(date)

    if (isInstallment) {
      resolvedStartsAt = new Date(installmentStartsAt!)
      resolvedEndsAt = new Date(installmentEndsAt!)

      try {
        installmentAmount = calculateInstallmentAmount(
          amount,
          resolvedStartsAt,
          resolvedEndsAt,
        )
      } catch {
        throw new BadRequestException(
          "Data final deve ser igual ou posterior à data inicial",
        )
      }
    }

    const id = randomUUID()
    const period = calendarDateInSaoPaulo(transactionDate)

    const transaction = await this.prisma.transaction.create({
      data: {
        id,
        seriesId: id,
        periodYear: period.year,
        periodMonth: period.month,
        description,
        amount,
        date: transactionDate,
        type,
        expenseKind: type === "EXPENSE" ? (expenseKind ?? "VARIABLE") : null,
        recurrence: type === "INCOME" ? (recurrence ?? "ONCE") : null,
        source: source || null,
        installmentStartsAt: resolvedStartsAt,
        installmentEndsAt: resolvedEndsAt,
        installmentAmount,
        accountId: context.accountId,
        categoryId,
        createdBy: user.userId,
      },
      include: {
        category: true,
      },
    })

    await this.createMovimentData.execute(transaction, context.membershipId)

    return {
      id: transaction.id,
      description: transaction.description,
      amount: transaction.amount.toString(),
      date: transaction.date.toISOString(),
      type: transaction.type,
      expenseKind: transaction.expenseKind,
      recurrence: transaction.recurrence,
      categoryName: transaction.category?.name || null,
      source: transaction.source,
      installmentStartsAt: transaction.installmentStartsAt?.toISOString() ?? null,
      installmentEndsAt: transaction.installmentEndsAt?.toISOString() ?? null,
      installmentAmount: transaction.installmentAmount?.toString() ?? null,
      createdAt: transaction.createdAt.toISOString(),
    }
  }
}
