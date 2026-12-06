import { AppModule } from "@/app.module"
import { PrismaService } from "@/prisma/prisma.service"
import { INestApplication } from "@nestjs/common"
import { JwtService } from "@nestjs/jwt"
import { Test } from "@nestjs/testing"
import request from "supertest"
import {
  createTitularWithWhitelabel,
  signAccessToken,
} from "../../../test/helpers/e2e-whitelabel"
import {
  getCurrentYearMonth,
  shiftMonth,
  startOfDaySaoPaulo,
} from "@/utils/timezone-date"

describe("Create Transaction (e2e)", () => {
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

  test("[POST] /transactions persists expense kind and income recurrence", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `txn-${Date.now()}@example.com`,
    })

    const accessToken = signAccessToken(jwt, setup)

    const expenseResponse = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Aluguel",
        amount: 1800,
        date: "2026-09-29T12:00:00.000Z",
        type: "EXPENSE",
        expenseKind: "FIXED",
        categoryName: "Moradia",
      })

    expect(expenseResponse.statusCode).toBe(201)
    expect(expenseResponse.body).toMatchObject({
      description: "Aluguel",
      type: "EXPENSE",
      expenseKind: "FIXED",
      recurrence: null,
      categoryName: "Moradia",
    })

    const incomeResponse = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Salário",
        amount: 5000,
        date: "2026-09-29T12:00:00.000Z",
        type: "INCOME",
        recurrence: "MONTHLY",
        source: "Trabalho",
      })

    expect(incomeResponse.statusCode).toBe(201)
    expect(incomeResponse.body).toMatchObject({
      description: "Salário",
      type: "INCOME",
      expenseKind: null,
      recurrence: "MONTHLY",
      source: "Trabalho",
    })

    const expenses = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(expenses.statusCode).toBe(200)
    expect(expenses.body.transactions[0]).toMatchObject({
      description: "Aluguel",
      expenseKind: "FIXED",
      installmentStartsAt: null,
      installmentEndsAt: null,
      installmentAmount: null,
    })

    const incomes = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "INCOME" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(incomes.statusCode).toBe(200)
    expect(incomes.body.transactions[0]).toMatchObject({
      description: "Salário",
      recurrence: "MONTHLY",
      source: "Trabalho",
    })
  })

  test("[POST] /transactions persists installment expense with calculated amount", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `installment-${Date.now()}@example.com`,
    })

    const accessToken = signAccessToken(jwt, setup)

    const response = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Notebook",
        amount: 1000,
        date: "2026-01-15T12:00:00.000Z",
        type: "EXPENSE",
        expenseKind: "INSTALLMENT",
        categoryName: "Educação",
        installmentStartsAt: "2026-01-15T12:00:00.000Z",
        installmentEndsAt: "2026-03-15T12:00:00.000Z",
      })

    expect(response.statusCode).toBe(201)
    expect(response.body).toMatchObject({
      description: "Notebook",
      type: "EXPENSE",
      expenseKind: "INSTALLMENT",
      amount: "1000",
      installmentAmount: "333.33",
      installmentStartsAt: "2026-01-15T12:00:00.000Z",
      installmentEndsAt: "2026-03-15T12:00:00.000Z",
      date: "2026-01-15T12:00:00.000Z",
    })

    const expenses = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(expenses.statusCode).toBe(200)
    expect(expenses.body.transactions[0]).toMatchObject({
      description: "Notebook",
      expenseKind: "INSTALLMENT",
      installmentAmount: "333.33",
      installmentStartsAt: "2026-01-15T12:00:00.000Z",
      installmentEndsAt: "2026-03-15T12:00:00.000Z",
    })
  })

  test("[POST] /transactions rejects installment with end before start", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `installment-invalid-${Date.now()}@example.com`,
    })

    const accessToken = signAccessToken(jwt, setup)

    const response = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Notebook",
        amount: 1000,
        date: "2026-03-15T12:00:00.000Z",
        type: "EXPENSE",
        expenseKind: "INSTALLMENT",
        categoryName: "Educação",
        installmentStartsAt: "2026-03-15T12:00:00.000Z",
        installmentEndsAt: "2026-01-15T12:00:00.000Z",
      })

    expect(response.statusCode).toBe(400)
  })

  test("[POST] /transactions keeps subscriptions out of expenses", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `sub-${Date.now()}@example.com`,
    })

    const accessToken = signAccessToken(jwt, setup)

    const subscriptionResponse = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Netflix",
        amount: 55.9,
        date: "2026-09-29T12:00:00.000Z",
        type: "SUBSCRIPTION",
      })

    expect(subscriptionResponse.statusCode).toBe(201)
    expect(subscriptionResponse.body).toMatchObject({
      description: "Netflix",
      type: "SUBSCRIPTION",
      expenseKind: null,
      recurrence: null,
      categoryName: "Assinatura",
    })

    const expenses = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(expenses.statusCode).toBe(200)
    expect(expenses.body.transactions).toEqual([])

    const subscriptions = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "SUBSCRIPTION" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(subscriptions.statusCode).toBe(200)
    expect(subscriptions.body.transactions[0]).toMatchObject({
      description: "Netflix",
      type: "SUBSCRIPTION",
    })
  })

  test("[GET] /transactions materializes recurring entries once, up to the current month", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `recurring-${Date.now()}@example.com`,
    })
    const accessToken = signAccessToken(jwt, setup)
    const current = getCurrentYearMonth()
    const previous = shiftMonth(current.year, current.month, -1)
    const ahead = shiftMonth(current.year, current.month, 2)
    const previousDate = startOfDaySaoPaulo(
      previous.year,
      previous.month,
      10,
    ).toISOString()
    const aheadDate = startOfDaySaoPaulo(ahead.year, ahead.month, 10).toISOString()

    const created = await Promise.all(
      [
        {
          description: "Aluguel",
          amount: 1500,
          date: previousDate,
          type: "EXPENSE",
          expenseKind: "FIXED",
        },
        {
          description: "Feira",
          amount: 80,
          date: previousDate,
          type: "EXPENSE",
          expenseKind: "VARIABLE",
        },
        {
          description: "Notebook",
          amount: 400,
          date: previousDate,
          type: "EXPENSE",
          expenseKind: "INSTALLMENT",
          installmentStartsAt: previousDate,
          installmentEndsAt: aheadDate,
        },
        {
          description: "Salário",
          amount: 5000,
          date: previousDate,
          type: "INCOME",
          recurrence: "MONTHLY",
        },
        {
          description: "Freelance",
          amount: 300,
          date: previousDate,
          type: "INCOME",
          recurrence: "ONCE",
        },
        {
          description: "Netflix",
          amount: 55.9,
          date: previousDate,
          type: "SUBSCRIPTION",
        },
      ].map((body) =>
        request(app.getHttpServer())
          .post("/transactions")
          .set("Authorization", `Bearer ${accessToken}`)
          .send(body),
      ),
    )

    for (const response of created) {
      expect(response.statusCode).toBe(201)
    }

    const expenses = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(expenses.statusCode).toBe(200)
    expect(expenses.body.total).toBe(5)

    const repeated = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "EXPENSE" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(repeated.body.total).toBe(5)

    const incomes = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "INCOME" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(incomes.body.total).toBe(3)

    const subscriptions = await request(app.getHttpServer())
      .get("/transactions")
      .query({ type: "SUBSCRIPTION" })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(subscriptions.body.total).toBe(2)
  })

  afterAll(async () => {
    await app.close()
  })
})
