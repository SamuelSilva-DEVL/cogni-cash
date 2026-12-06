import { Injectable, Logger } from "@nestjs/common"
import { Cron } from "@nestjs/schedule"
import { PrismaService } from "@/prisma/prisma.service"
import { GetMonthDataService } from "@/services/metrics/get-month-data"
import { getPreviousMonthDateRange } from "@/utils/timezone-date"

@Injectable()
export class SnapshotService {
  private readonly logger = new Logger(SnapshotService.name)

  constructor(
    private prisma: PrismaService,
    private monthData: GetMonthDataService,
  ) {}

  @Cron("0 0 1 * *", {
    timeZone: "America/Sao_Paulo",
    name: "Criar snapshot do mês",
  })
  async createMonthlySnapshots() {
    const members = await this.prisma.accountMember.findMany({
      select: { id: true, accountId: true },
    })

    const membersByAccount = new Map<string, string[]>()
    for (const member of members) {
      const memberIds = membersByAccount.get(member.accountId) ?? []
      memberIds.push(member.id)
      membersByAccount.set(member.accountId, memberIds)
    }

    const range = getPreviousMonthDateRange()

    for (const [accountId, memberIds] of membersByAccount) {
      try {
        const totals = await this.monthData.getMonthData(accountId, range)
        const snapshot = {
          month: range.month,
          year: range.year,
          totalVariableExpenses: totals.totalVariableExpenses,
          totalFixedExpenses: totals.totalFixedExpenses,
          totalSubscriptions: totals.totalSubscriptions,
          totalIncomes: totals.totalIncomes,
        }

        await Promise.all(
          memberIds.map((accountMemberId) =>
            this.prisma.snapshot.upsert({
              where: { accountMemberId },
              create: { accountMemberId, ...snapshot },
              update: snapshot,
            }),
          ),
        )
      } catch (error) {
        this.logger.error(
          `Falha ao criar snapshot da conta ${accountId}`,
          error instanceof Error ? error.stack : String(error),
        )
      }
    }

    this.logger.log(
      `Snapshots de ${range.month}/${range.year} processados para ${members.length} membros`,
    )
  }
}
