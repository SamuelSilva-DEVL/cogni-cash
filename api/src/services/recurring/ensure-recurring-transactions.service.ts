import { PrismaService } from "@/prisma/prisma.service"
import { planRecurringOccurrences } from "@/utils/recurring-transactions"
import { Injectable } from "@nestjs/common"

@Injectable()
export class EnsureRecurringTransactionsService {
  constructor(private prisma: PrismaService) {}

  async ensureUpTo(accountId: string, year: number, month: number) {
    const existing = await this.prisma.transaction.findMany({
      where: { accountId },
    })

    const planned = planRecurringOccurrences(existing, year, month)
    if (planned.length === 0) return

    await this.prisma.transaction.createMany({
      data: planned,
      skipDuplicates: true,
    })
  }
}
