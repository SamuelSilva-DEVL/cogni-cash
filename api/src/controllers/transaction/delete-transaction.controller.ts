import { Controller, Delete, HttpCode, NotFoundException, Param, UnauthorizedException, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { WRITE_FINANCE_ROLES } from "@/auth/account-member-role";
import { JwtAuthGuard } from "@/auth/jwt-auth.guard";
import { RequireRoles } from "@/auth/require-roles.decorator";
import { RolesGuard } from "@/auth/roles.guard";
import { PrismaService } from "@/prisma/prisma.service";
import { AccountContextService } from "@/services/account-context.service";
import { CurrentUser } from "@/auth/current-user-decorator";
import type { UserPayload } from "@/auth/jwt.strategy";

@ApiTags("Transactions")
@ApiBearerAuth()
@Controller("/transactions/:id")
@UseGuards(JwtAuthGuard, RolesGuard)
export class DeleteTransactionController {
  constructor(private prisma: PrismaService, private accountContext: AccountContextService) {}

  @Delete()
  @RequireRoles(...WRITE_FINANCE_ROLES)
  @HttpCode(200)
  @ApiOperation({ summary: "Deletar transação" })
  async deleteTransaction(@Param("id") id: string, @CurrentUser() user: UserPayload) {
    const account = await this.accountContext.resolve(user)

    if (!account) {
      throw new UnauthorizedException("Conta não encontrada")
    }

    const transaction = await this.prisma.transaction.findUnique({ where: { id, accountId: account.accountId } })

    if (!transaction) {
      throw new NotFoundException("Transação não encontrada")
    }

    return this.prisma.transaction.delete({ where: { id } })
  }
}