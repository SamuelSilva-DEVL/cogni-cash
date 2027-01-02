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

describe("Monthly summary (e2e)", () => {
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

  test("[GET] /metrics/monthly-summary uses current month by default and dates when filtered", async () => {
    const current = getCurrentYearMonth()
    const previous = shiftMonth(current.year, current.month, -1)
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `monthly-summary-${Date.now()}@example.com`,
    })
    const accessToken = signAccessToken(jwt, setup)

    await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Mercado atual",
        amount: 80,
        date: isoDate(current.year, current.month, 8),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
        categoryName: "Alimentação",
      })
      .expect(201)

    await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Mercado anterior",
        amount: 40,
        date: isoDate(previous.year, previous.month, 8),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
        categoryName: "Alimentação",
      })
      .expect(201)

    const currentSummary = await request(app.getHttpServer())
      .get("/metrics/monthly-summary")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200)

    expect(currentSummary.body.variableExpenses.total).toBe(80)

    const previousSummary = await request(app.getHttpServer())
      .get("/metrics/monthly-summary")
      .query({
        dateFrom: dateOnly(previous.year, previous.month, 1),
        dateTo: dateOnly(previous.year, previous.month, 28),
      })
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200)

    expect(previousSummary.body.variableExpenses.total).toBe(40)

    await request(app.getHttpServer())
      .get("/metrics/monthly-summary")
      .query({ dateFrom: "2026-13-01" })
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(400)

    await request(app.getHttpServer())
      .get("/metrics/monthly-summary")
      .query({ dateFrom: "2025-01-01", dateTo: "2026-01-02" })
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(400)
  })

  test("[GET] /metrics/monthly-summary returns 401 without token", async () => {
    const response = await request(app.getHttpServer()).get(
      "/metrics/monthly-summary",
    )

    expect(response.statusCode).toBe(401)
  })

  afterAll(async () => {
    await app.close()
  })
})
