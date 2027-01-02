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

describe("Recent Moviments (e2e)", () => {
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

  test("[GET] /metrics/recent-moviments lists transactions with creator name", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `recent-${Date.now()}@example.com`,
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
        expenseKind: "VARIABLE",
        categoryName: "Moradia",
      })

    expect(expenseResponse.statusCode).toBe(201)

    const incomeResponse = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Salário",
        amount: 5000,
        date: "2026-09-30T12:00:00.000Z",
        type: "INCOME",
        recurrence: "ONCE",
        source: "Trabalho",
      })

    expect(incomeResponse.statusCode).toBe(201)

    const response = await request(app.getHttpServer())
      .get("/metrics/recent-moviments")
      .set("Authorization", `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body.recentMoviments).toHaveLength(2)
    expect(response.body).toMatchObject({
      page: 1,
      pageSize: 10,
      total: 2,
      returned: 2,
      hasNextPage: false,
    })
    expect(response.body.recentMoviments[0]).toMatchObject({
      description: "Salário",
      amount: "5000",
      type: "INCOME",
      expenseKind: null,
      createdByName: "John Doe",
    })
    expect(response.body.recentMoviments[1]).toMatchObject({
      description: "Aluguel",
      amount: "1800",
      type: "EXPENSE",
      expenseKind: "VARIABLE",
      createdByName: "John Doe",
    })
  })

  test("[GET] /metrics/recent-moviments paginates results", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `recent-page-${Date.now()}@example.com`,
    })
    const accessToken = signAccessToken(jwt, setup)

    for (let index = 1; index <= 3; index += 1) {
      const created = await request(app.getHttpServer())
        .post("/transactions")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          description: `Movimento ${index}`,
          amount: 10 * index,
          date: `2026-09-0${index}T12:00:00.000Z`,
          type: "EXPENSE",
          expenseKind: "VARIABLE",
        })

      expect(created.statusCode).toBe(201)
    }

    const firstPage = await request(app.getHttpServer())
      .get("/metrics/recent-moviments")
      .query({ page: 1, perPage: 2 })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(firstPage.statusCode).toBe(200)
    expect(firstPage.body.recentMoviments).toHaveLength(2)
    expect(firstPage.body.recentMoviments[0].description).toBe("Movimento 3")
    expect(firstPage.body.recentMoviments[1].description).toBe("Movimento 2")
    expect(firstPage.body).toMatchObject({
      page: 1,
      pageSize: 2,
      total: 3,
      returned: 2,
      hasNextPage: true,
    })

    const secondPage = await request(app.getHttpServer())
      .get("/metrics/recent-moviments")
      .query({ page: 2, perPage: 2 })
      .set("Authorization", `Bearer ${accessToken}`)

    expect(secondPage.statusCode).toBe(200)
    expect(secondPage.body.recentMoviments).toHaveLength(1)
    expect(secondPage.body.recentMoviments[0].description).toBe("Movimento 1")
    expect(secondPage.body).toMatchObject({
      page: 2,
      pageSize: 2,
      total: 3,
      returned: 1,
      hasNextPage: false,
    })
  })

  test("[GET] /metrics/recent-moviments follows update and delete", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `recent-sync-${Date.now()}@example.com`,
    })
    const accessToken = signAccessToken(jwt, setup)

    const created = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Aluguel",
        amount: 1800,
        date: "2026-09-29T12:00:00.000Z",
        type: "EXPENSE",
        expenseKind: "VARIABLE",
        categoryName: "Moradia",
      })

    expect(created.statusCode).toBe(201)

    const updated = await request(app.getHttpServer())
      .patch(`/transactions/${created.body.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Aluguel",
        amount: 1900,
        date: "2026-09-29T12:00:00.000Z",
        type: "EXPENSE",
        expenseKind: "VARIABLE",
        categoryName: "Moradia",
      })

    expect(updated.statusCode).toBe(200)

    const afterUpdate = await request(app.getHttpServer())
      .get("/metrics/recent-moviments")
      .set("Authorization", `Bearer ${accessToken}`)

    expect(afterUpdate.statusCode).toBe(200)
    expect(afterUpdate.body.recentMoviments).toHaveLength(1)
    expect(afterUpdate.body.recentMoviments[0]).toMatchObject({
      description: "Aluguel",
      amount: "1900",
    })

    const deleted = await request(app.getHttpServer())
      .delete(`/transactions/${created.body.id}`)
      .set("Authorization", `Bearer ${accessToken}`)

    expect(deleted.statusCode).toBe(200)

    const afterDelete = await request(app.getHttpServer())
      .get("/metrics/recent-moviments")
      .set("Authorization", `Bearer ${accessToken}`)

    expect(afterDelete.statusCode).toBe(200)
    expect(afterDelete.body.recentMoviments).toHaveLength(0)
  })

  test("[GET] /metrics/recent-moviments includes materialized recurring rows", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `recent-recurring-${Date.now()}@example.com`,
    })
    const accessToken = signAccessToken(jwt, setup)
    const current = getCurrentYearMonth()
    const previous = shiftMonth(current.year, current.month, -1)
    const previousDate = `${previous.year}-${String(previous.month).padStart(2, "0")}-10T12:00:00.000Z`

    const created = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Salário",
        amount: 5000,
        date: previousDate,
        type: "INCOME",
        recurrence: "MONTHLY",
        source: "Trabalho",
      })

    expect(created.statusCode).toBe(201)

    const response = await request(app.getHttpServer())
      .get("/metrics/recent-moviments")
      .set("Authorization", `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body.recentMoviments.length).toBeGreaterThanOrEqual(2)
    expect(
      response.body.recentMoviments.map(
        (item: { description: string }) => item.description,
      ),
    ).toEqual(expect.arrayContaining(["Salário"]))
    expect(response.body.recentMoviments[0].createdByName).toBe("John Doe")
  })

  test("[GET] /metrics/recent-moviments keeps other accounts out", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `recent-owner-${Date.now()}@example.com`,
    })
    const other = await createTitularWithWhitelabel(prisma, {
      email: `recent-other-${Date.now()}@example.com`,
    })
    const accessToken = signAccessToken(jwt, setup)
    const otherToken = signAccessToken(jwt, other)

    const created = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Conta A",
        amount: 50,
        date: "2026-09-10T12:00:00.000Z",
        type: "EXPENSE",
        expenseKind: "VARIABLE",
      })

    expect(created.statusCode).toBe(201)

    const otherCreated = await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${otherToken}`)
      .send({
        description: "Conta B",
        amount: 80,
        date: "2026-09-11T12:00:00.000Z",
        type: "EXPENSE",
        expenseKind: "VARIABLE",
      })

    expect(otherCreated.statusCode).toBe(201)

    const response = await request(app.getHttpServer())
      .get("/metrics/recent-moviments")
      .set("Authorization", `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(
      response.body.recentMoviments.map(
        (item: { description: string }) => item.description,
      ),
    ).toEqual(["Conta A"])
  })

  afterAll(async () => {
    await app.close()
  })
})
