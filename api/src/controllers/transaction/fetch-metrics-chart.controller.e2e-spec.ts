import { AppModule } from "@/app.module"
import { PrismaService } from "@/prisma/prisma.service"
import { getCurrentYearMonth, shiftMonth } from "@/utils/timezone-date"
import { INestApplication } from "@nestjs/common"
import { JwtService } from "@nestjs/jwt"
import { Test } from "@nestjs/testing"
import request from "supertest"
import {
  createTitularWithWhitelabel,
  signAccessToken,
} from "../../../test/helpers/e2e-whitelabel"

function isoDate(year: number, month: number, day: number) {
  const monthText = String(month).padStart(2, "0")
  const dayText = String(day).padStart(2, "0")
  return `${year}-${monthText}-${dayText}T12:00:00.000Z`
}

function dateOnly(year: number, month: number, day: number) {
  return isoDate(year, month, day).slice(0, 10)
}

describe("Metrics chart (e2e)", () => {
  let app: INestApplication
  let prisma: PrismaService
  let jwt: JwtService

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL environment variable is not set")
    }

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleRef.createNestApplication()
    prisma = moduleRef.get(PrismaService)
    jwt = moduleRef.get(JwtService)

    await app.init()
  })

  test("[GET] /transactions/metrics-chart filters by optional dates", async () => {
    const current = getCurrentYearMonth()
    const previous = shiftMonth(current.year, current.month, -1)
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `metrics-chart-${Date.now()}@example.com`,
    })
    const accessToken = signAccessToken(jwt, setup)

    await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Padaria atual",
        amount: 25,
        date: isoDate(current.year, current.month, 4),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
      })
      .expect(201)

    await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Padaria anterior",
        amount: 15,
        date: isoDate(previous.year, previous.month, 4),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
      })
      .expect(201)

    const currentChart = await request(app.getHttpServer())
      .get("/transactions/metrics-chart")
      .query({ range: "MONTH" })
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200)

    const currentTotal = currentChart.body.transactions.reduce(
      (sum: number, point: { total: number }) => sum + point.total,
      0,
    )
    expect(currentTotal).toBe(25)

    const previousChart = await request(app.getHttpServer())
      .get("/transactions/metrics-chart")
      .query({
        range: "DAY",
        dateFrom: dateOnly(previous.year, previous.month, 1),
        dateTo: dateOnly(previous.year, previous.month, 28),
      })
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200)

    const previousTotal = previousChart.body.transactions.reduce(
      (sum: number, point: { total: number }) => sum + point.total,
      0,
    )
    expect(previousTotal).toBe(15)
  })

  afterAll(async () => {
    await app.close()
  })
})
