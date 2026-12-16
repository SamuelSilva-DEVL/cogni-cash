import { READ_ROLES } from "@/auth/account-member-role";
import { CurrentUser } from "@/auth/current-user-decorator";
import { JwtAuthGuard } from "@/auth/jwt-auth.guard";
import { type UserPayload } from "@/auth/jwt.strategy";
import { RequireRoles } from "@/auth/require-roles.decorator";
import { RolesGuard } from "@/auth/roles.guard";
import { AccountContextService } from "@/services/account-context.service";
import { GetInstallmentChartService } from "@/services/metrics/get-installment-chart";
import { Controller, Get, UseGuards } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";

@ApiTags("Metrics")
@ApiBearerAuth()
@Controller("/metrics")
@UseGuards(JwtAuthGuard, RolesGuard)
export class InstallmentChartController {
  constructor(
    private accountContext: AccountContextService,
    private installmentChart: GetInstallmentChartService,
  ) {}

  @Get("/installments-chart")
  @RequireRoles(...READ_ROLES)
  @ApiOperation({
    summary: "Parcelas do ano corrente agrupadas por mês",
    description:
      "Cada mês traz a soma dos valores da parcela, a quantidade de parcelas com vencimento naquele mês e a lista com descrição e valor de cada uma. Meses futuros usam o cronograma já cadastrado. A série materializada conta uma vez por mês.",
  })
  @ApiResponse({
    status: 200,
    description: "Doze meses do ano corrente, em America/Sao_Paulo",
    schema: {
      example: {
        year: 2026,
        months: [
          {
            month: 1,
            periodo: "Janeiro",
            total: 333.33,
            count: 1,
            installments: [
              {
                seriesId: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
                description: "Notebook",
                amount: 333.33,
              },
            ],
          },
        ],
      },
    },
  })
  @ApiResponse({ status: 401, description: "Não autenticado" })
  async handle(@CurrentUser() user: UserPayload) {
    const account = await this.accountContext.resolve(user);
    return this.installmentChart.execute(account.accountId);
  }
}
