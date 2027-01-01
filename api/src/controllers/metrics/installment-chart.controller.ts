import { READ_ROLES } from "@/auth/account-member-role";
import { CurrentUser } from "@/auth/current-user-decorator";
import { JwtAuthGuard } from "@/auth/jwt-auth.guard";
import { type UserPayload } from "@/auth/jwt.strategy";
import { RequireRoles } from "@/auth/require-roles.decorator";
import { RolesGuard } from "@/auth/roles.guard";
import { ZodValidationPipe } from "@/pipes/zod-validation-pipe";
import { AccountContextService } from "@/services/account-context.service";
import { GetInstallmentChartService } from "@/services/metrics/get-installment-chart";
import { optionalQueryDateSchema } from "@/utils/query-filters";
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
  year: z.preprocess(
    (value) => {
      if (value === undefined || value === null) return undefined;
      if (typeof value === "string" && value.trim() === "") return undefined;
      return value;
    },
    z.coerce.number().int().min(2000).max(2100).optional(),
  ),
  dateFrom: optionalQueryDateSchema,
  dateTo: optionalQueryDateSchema,
});

type QuerySchema = z.infer<typeof querySchema>;

const queryValidationPipe = new ZodValidationPipe(querySchema);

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
    summary: "Parcelas de um ano agrupadas por mês",
    description:
      "Sem year, usa o ano corrente em America/Sao_Paulo. Sem dateFrom/dateTo, mantém o ano selecionado. Com datas, agrupa as parcelas dos meses do intervalo. Cada mês traz a soma dos valores da parcela, a quantidade de parcelas com vencimento naquele mês e a lista com descrição e valor de cada uma. years lista os anos disponíveis no filtro.",
  })
  @ApiQuery({ name: "year", required: false, example: 2026 })
  @ApiQuery({ name: "dateFrom", required: false, example: "2026-12-01" })
  @ApiQuery({ name: "dateTo", required: false, example: "2026-12-31" })
  @ApiResponse({
    status: 200,
    description: "Doze meses do ano corrente, em America/Sao_Paulo",
    schema: {
      example: {
        year: 2026,
        years: [2025, 2026, 2027],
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
                currentInstallment: 1,
                installmentCount: 3,
              },
            ],
          },
        ],
      },
    },
  })
  @ApiResponse({ status: 401, description: "Não autenticado" })
  @ApiResponse({ status: 400, description: "Ano inválido" })
  async handle(
    @CurrentUser() user: UserPayload,
    @Query(queryValidationPipe) query: QuerySchema,
  ) {
    const account = await this.accountContext.resolve(user);
    return this.installmentChart.execute(account.accountId, query.year, new Date(), {
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
    });
  }
}
