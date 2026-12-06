import { WRITE_FINANCE_ROLES } from "@/auth/account-member-role";
import { CurrentUser } from "@/auth/current-user-decorator";
import { JwtAuthGuard } from "@/auth/jwt-auth.guard";
import type { UserPayload } from "@/auth/jwt.strategy";
import { RequireRoles } from "@/auth/require-roles.decorator";
import { RolesGuard } from "@/auth/roles.guard";
import { ZodValidationPipe } from "@/pipes/zod-validation-pipe";
import { PrismaService } from "@/prisma/prisma.service";
import { AccountContextService } from "@/services/account-context.service";
import { BadRequestException, Body, ConflictException, Controller, HttpCode, NotFoundException, Param, Patch, UnauthorizedException, UseGuards } from "@nestjs/common";
import { calculateInstallmentAmount } from "@/utils/installment";
import { calendarDateInSaoPaulo } from "@/utils/timezone-date";
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import z from "zod";

const updateTransactionBodySchema = z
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

type UpdateTransactionBodySchema = z.infer<typeof updateTransactionBodySchema>

const bodyValidationPipe = new ZodValidationPipe(updateTransactionBodySchema)

@ApiTags("Transactions")
@ApiBearerAuth()
@Controller("/transactions/:id")
@UseGuards(JwtAuthGuard, RolesGuard)
export class UpdateTransactionController {
    constructor(private prisma: PrismaService, private accountContext: AccountContextService) {}
    
    @Patch()
    @RequireRoles(...WRITE_FINANCE_ROLES)
    @HttpCode(200)
    @ApiOperation({ summary: "Atualizar transação" })
    @ApiBody({
        schema: {
            example: {
                description: "Salário do mês",
                amount: 5000,
                date: "2026-03-29T10:00:00Z",
                type: "INCOME",
                recurrence: "MONTHLY",
                categoryName: "Assinatura",
                source: "Trabalho",
                installmentStartsAt: "2026-03-29T10:00:00Z",
                installmentEndsAt: "2026-03-29T10:00:00Z",
            },
        },
    })
    @ApiResponse({ status: 200, description: "Transação atualizada com sucesso" })
    @ApiResponse({ status: 401, description: "Não autenticado" })
    @ApiResponse({ status: 403, description: "Sem permissão" })
    @ApiResponse({ status: 404, description: "Transação não encontrada" })
    async updateTransaction(@Param("id") id: string, @Body(bodyValidationPipe) body: UpdateTransactionBodySchema, @CurrentUser() user: UserPayload){
        const account = await this.accountContext.resolve(user)

        if (!account) {
            throw new UnauthorizedException("Conta não encontrada")
        }

        const existing = await this.prisma.transaction.findUnique({ where: { id, accountId: account.accountId } })

        if (!existing) {
            throw new NotFoundException("Transação não encontrada")
        }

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

        let categoryId: string | null = null

        if (categoryName) {
            let category = await this.prisma.category.findFirst({
                where: {
                    name: categoryName,
                    accountId: account.accountId,
                },
            })

            if (!category) {
                category = await this.prisma.category.create({
                    data: {
                        name: categoryName,
                        accountId: account.accountId,
                    },
                })
            }

            categoryId = category.id
        }

        const isInstallment = type === "EXPENSE" && expenseKind === "INSTALLMENT"
        const transactionDate = new Date(date)
        let resolvedStartsAt: Date | null = null
        let resolvedEndsAt: Date | null = null
        let installmentAmount: number | null = null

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

        const period = calendarDateInSaoPaulo(transactionDate)

        const transaction = await this.prisma.transaction.update({
            where: { id },
            data: {
                description,
                amount,
                date: transactionDate,
                type,
                expenseKind: type === "EXPENSE" ? (expenseKind ?? "VARIABLE") : null,
                recurrence: type === "INCOME" ? (recurrence ?? "ONCE") : null,
                source: type === "INCOME" ? (source || null) : null,
                installmentStartsAt: resolvedStartsAt,
                installmentEndsAt: resolvedEndsAt,
                installmentAmount,
                categoryId,
                periodYear: period.year,
                periodMonth: period.month,
            },
            include: { category: true },
        }).catch((error) => {
            if (error.code === "P2002") {
                throw new ConflictException(
                    "Já existe uma transação desta série neste mês",
                )
            }

            throw error
        })

        return {
            statusCode: 200,
            transaction: {
                id: transaction.id,
                description: transaction.description,
                amount: transaction.amount.toString(),
                date: transaction.date.toISOString(),
                type: transaction.type,
                expenseKind: transaction.expenseKind,
                recurrence: transaction.recurrence,
                categoryName: transaction.category?.name ?? null,
                source: transaction.source,
                installmentStartsAt: transaction.installmentStartsAt?.toISOString() ?? null,
                installmentEndsAt: transaction.installmentEndsAt?.toISOString() ?? null,
                installmentAmount: transaction.installmentAmount?.toString() ?? null,
                createdAt: transaction.createdAt.toISOString(),
            },
        }
    }
}