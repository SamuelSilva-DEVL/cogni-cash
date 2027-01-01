import { Controller, Get, Query, UseGuards } from "@nestjs/common"
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger"
import { READ_ROLES } from "@/auth/account-member-role"
import { CurrentUser } from "@/auth/current-user-decorator"
import { JwtAuthGuard } from "@/auth/jwt-auth.guard"
import { type UserPayload } from "@/auth/jwt.strategy"
import { RequireRoles } from "@/auth/require-roles.decorator"
import { RolesGuard } from "@/auth/roles.guard"
import { ZodValidationPipe } from "@/pipes/zod-validation-pipe"
import { FinancialHealthService } from "@/services/financial-health/financial-health.service"
import z from "zod"

const periodQuerySchema = z.object({
  period: z
    .string()
    .regex(
      /^\d{4}-(0[1-9]|1[0-2])$/,
      "Período deve estar no formato YYYY-MM",
    )
    .optional(),
})

type PeriodQuery = z.infer<typeof periodQuerySchema>

const queryValidationPipe = new ZodValidationPipe(periodQuerySchema)

@ApiTags("Financial health")
@ApiBearerAuth()
@Controller("/financial-health")
@UseGuards(JwtAuthGuard, RolesGuard)
export class FetchFinancialHealthController {
  constructor(private financialHealth: FinancialHealthService) {}

  @Get()
  @RequireRoles(...READ_ROLES)
  @ApiOperation({
    summary: "Calcular a saúde financeira da conta no mês",
  })
  @ApiQuery({
    name: "period",
    required: false,
    example: "2026-06",
    description:
      "Mês de referência no formato YYYY-MM. Padrão: mês atual em America/Sao_Paulo.",
  })
  @ApiResponse({ status: 200, description: "Saúde financeira calculada" })
  @ApiResponse({ status: 400, description: "Período inválido" })
  @ApiResponse({ status: 401, description: "Não autenticado" })
  @ApiResponse({ status: 403, description: "Sem permissão" })
  async handle(
    @Query(queryValidationPipe) query: PeriodQuery,
    @CurrentUser() user: UserPayload,
  ) {
    return this.financialHealth.report(user, query.period)
  }
}
