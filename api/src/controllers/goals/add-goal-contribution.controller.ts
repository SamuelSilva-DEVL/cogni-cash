import {
  BadRequestException,
  Body,
  Controller,
  NotFoundException,
  Param,
  Post,
  UseGuards,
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
import { startOfDaySaoPaulo } from "@/utils/timezone-date"
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
  ApiParam,
} from "@nestjs/swagger"
import z from "zod"

const calendarDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/

export function parseContributionDate(value: string) {
  const match = calendarDatePattern.exec(value)
  if (match) {
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    const utc = new Date(Date.UTC(year, month - 1, day))

    if (
      utc.getUTCFullYear() !== year ||
      utc.getUTCMonth() !== month - 1 ||
      utc.getUTCDate() !== day
    ) {
      return null
    }

    return startOfDaySaoPaulo(year, month, day)
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

const addContributionBodySchema = z.object({
  amount: z.number().positive("Informe um valor maior que zero"),
  date: z.string().refine((value) => parseContributionDate(value) !== null, {
    message: "Data inválida",
  }),
})

type AddContributionBodySchema = z.infer<typeof addContributionBodySchema>

const bodyValidationPipe = new ZodValidationPipe(addContributionBodySchema)

@ApiTags("Goals")
@ApiBearerAuth()
@Controller("/goals")
@UseGuards(JwtAuthGuard, RolesGuard)
export class AddGoalContributionController {
  constructor(
    private prisma: PrismaService,
    private accountContext: AccountContextService,
  ) {}

  @Post("/goal/:id/contributions")
  @RequireRoles(...WRITE_FINANCE_ROLES)
  @ApiOperation({ summary: "Adicionar valor ao progresso da meta" })
  @ApiParam({
    name: "id",
    description: "ID da meta financeira",
    type: String,
  })
  @ApiBody({
    description: "Data e valor do aporte. O valor é somado ao progresso atual.",
    schema: {
      example: {
        amount: 500,
        date: "2026-05-15",
      },
    },
  })
  @ApiResponse({ status: 201, description: "Valor adicionado à meta com sucesso" })
  @ApiResponse({ status: 400, description: "Dados inválidos" })
  @ApiResponse({ status: 401, description: "Não autenticado" })
  @ApiResponse({ status: 403, description: "Sem permissão" })
  @ApiResponse({ status: 404, description: "Meta financeira não encontrada" })
  async handle(
    @Param("id") id: string,
    @Body(bodyValidationPipe) body: AddContributionBodySchema,
    @CurrentUser() user: UserPayload,
  ) {
    const context = await this.accountContext.resolve(user)
    const date = parseContributionDate(body.date)
    const amount = Math.round(body.amount * 100) / 100

    if (!date || amount <= 0) {
      throw new BadRequestException("Informe uma data e um valor maior que zero")
    }

    const goal = await this.prisma.goal.findUnique({
      where: { id, accountId: context.accountId },
      include: {
        contributions: {
          select: { id: true },
          take: 1,
        },
      },
    })

    if (!goal) {
      throw new NotFoundException("Meta financeira não encontrada")
    }

    const openingAmount = Number(goal.currentAmount)

    await this.prisma.$transaction(async (tx) => {
      if (goal.contributions.length === 0 && openingAmount > 0) {
        await tx.goalContribution.create({
          data: {
            goalId: goal.id,
            amount: openingAmount,
            date: goal.createdAt,
          },
        })
      }

      await tx.goalContribution.create({
        data: {
          goalId: goal.id,
          amount,
          date,
        },
      })

      await tx.goal.update({
        where: { id: goal.id },
        data: {
          currentAmount: { increment: amount },
        },
      })
    })

    return { message: "Valor adicionado à meta com sucesso" }
  }
}
