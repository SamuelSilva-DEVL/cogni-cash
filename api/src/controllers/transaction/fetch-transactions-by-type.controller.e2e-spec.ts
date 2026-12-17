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

function descriptions(body: { transactions: { description: string }[] }) {
  return body.transactions.map((item) => item.description).sort()
}

describe("Fetch transactions by type filters (e2e)", () => {
  let app: INestApplication
  let accessToken: string
  let current: { year: number; month: number }
  let previous: { year: number; month: number }

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL environment variable is not set")
    }

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleRef.createNestApplication()
    const prisma = moduleRef.get(PrismaService)
    const jwt = moduleRef.get(JwtService)
    await app.init()

    const setup = await createTitularWithWhitelabel(prisma, {
      email: `filters-${Date.now()}@example.com`,
    })
    accessToken = signAccessToken(jwt, setup)

    const other = await createTitularWithWhitelabel(prisma, {
      email: `filters-other-${Date.now()}@example.com`,
    })
    const otherToken = signAccessToken(jwt, other)

    current = getCurrentYearMonth()
    previous = shiftMonth(current.year, current.month, -1)

    const transactions = [
      {
        description: "Mercado",
        amount: 50,
        date: isoDate(current.year, current.month, 2),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
        categoryName: "Alimentação",
      },
      {
        description: "Uber",
        amount: 30,
        date: isoDate(previous.year, previous.month, 15),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
        categoryName: "Transporte",
      },
      {
        description: "Aluguel",
        amount: 1800,
        date: isoDate(current.year, current.month, 10),
        type: "EXPENSE",
        expenseKind: "FIXED",
        categoryName: "Moradia",
      },
      {
        description: "Sem categoria",
        amount: 15,
        date: isoDate(current.year, current.month, 3),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
      },
      {
        description: "Diversos",
        amount: 70,
        date: isoDate(current.year, current.month, 4),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
        categoryName: "Outros",
      },
      {
        description: "Padaria A",
        amount: 12,
        date: isoDate(current.year, current.month, 8),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
        categoryName: "Alimentação",
      },
      {
        description: "Padaria B",
        amount: 18,
        date: isoDate(current.year, current.month, 9),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
        categoryName: "Alimentação",
      },
      {
        description: "Freelance",
        amount: 800,
        date: isoDate(current.year, current.month, 2),
        type: "INCOME",
        recurrence: "ONCE",
        source: "Cliente A",
      },
      {
        description: "Salário",
        amount: 5000,
        date: isoDate(current.year, current.month, 5),
        type: "INCOME",
        recurrence: "MONTHLY",
        source: "Trabalho",
      },
      {
        description: "Mesada",
        amount: 200,
        date: isoDate(current.year, current.month, 6),
        type: "INCOME",
        recurrence: "ONCE",
      },
      {
        description: "Netflix",
        amount: 39.9,
        date: isoDate(current.year, current.month, 10),
        type: "SUBSCRIPTION",
        categoryName: "Assinatura",
      },
    ]

    for (const transaction of transactions) {
      const response = await request(app.getHttpServer())
        .post("/transactions")
        .set("Authorization", `Bearer ${accessToken}`)
        .send(transaction)

      expect(response.statusCode).toBe(201)
    }

    const foreign = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${otherToken}`)
      .send({
        description: "Mercado secreto",
        amount: 50,
        date: isoDate(current.year, current.month, 2),
        type: "EXPENSE",
        expenseKind: "VARIABLE",
        categoryName: "Alimentação",
      })

    expect(foreign.statusCode).toBe(201)
  })

  test("[GET] /transactions filters expenses and keeps other accounts out", async () => {
    const all = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(all.statusCode).toBe(200)
    expect(all.body.total).toBe(7)

    const bySearch = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE", search: "MERCADO" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(bySearch.body.total).toBe(1)
    expect(descriptions(bySearch.body)).toEqual(["Mercado"])

    const byCategory = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE", categoryName: "transporte" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(descriptions(byCategory.body)).toEqual(["Uber"])

    const byKind = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE", expenseKind: "FIXED" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(descriptions(byKind.body)).toEqual(["Aluguel"])

    const byDate = await request(app.getHttpServer())
      .get("/transactions")
      .query({
        type: "EXPENSE",
        dateFrom: dateOnly(current.year, current.month, 1),
        dateTo: dateOnly(current.year, current.month, 5),
      })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(descriptions(byDate.body)).toEqual([
      "Diversos",
      "Mercado",
      "Sem categoria",
    ])

    const byAmount = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE", amountMin: 40, amountMax: 80 })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(descriptions(byAmount.body)).toEqual(["Diversos", "Mercado"])

    const others = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE", categoryName: "Outros" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(descriptions(others.body)).toEqual(["Diversos", "Sem categoria"])

    const page = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE", search: "padaria", perPage: 1 })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(page.body.total).toBe(2)
    expect(page.body.returned).toBe(1)
    expect(page.body.hasNextPage).toBe(true)

    const empty = await request(app.getHttpServer())
      .get("/transactions")
      .query({
        type: "EXPENSE",
        search: "mercado",
        categoryName: "Transporte",
      })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(empty.body.total).toBe(0)
    expect(empty.body.transactions).toEqual([])
  })

  test("[GET] /transactions filters income origin and recurrence", async () => {
    const once = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "INCOME", recurrence: "ONCE" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(descriptions(once.body)).toEqual(["Freelance", "Mesada"])

    const bySource = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "INCOME", search: "cliente" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(descriptions(bySource.body)).toEqual(["Freelance"])

    const descriptionFallback = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "INCOME", search: "mesada" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(descriptions(descriptionFallback.body)).toEqual(["Mesada"])

    const ignoresDescriptionWhenSourceExists = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "INCOME", search: "salário" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(ignoresDescriptionWhenSourceExists.body.total).toBe(0)

    const byOrigin = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "INCOME", search: "trabalho" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(descriptions(byOrigin.body)).toEqual(["Salário"])
  })

  test("[GET] /transactions filters subscriptions", async () => {
    const response = await request(app.getHttpServer())
      .get("/transactions")
      .query({
        type: "SUBSCRIPTION",
        search: "netflix",
        categoryName: "Assinatura",
        amountMin: 30,
        amountMax: 50,
      })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(descriptions(response.body)).toEqual(["Netflix"])
  })

  test("[GET] /transactions rejects invalid filters", async () => {
    const invalidDate = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE", dateFrom: "2026-02-31" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(invalidDate.statusCode).toBe(400)

    const invalidKind = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE", expenseKind: "fixo" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(invalidKind.statusCode).toBe(400)
  })

  afterAll(async () => {
    await app.close()
  })
})
