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

  test("[POST] /transactions registers recent moviments", async () => {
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
        expenseKind: "FIXED",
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
        recurrence: "MONTHLY",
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
      transactionType: "INCOME",
      expenseKind: null,
      accountMember: {
        role: "OWNER",
        user: {
          name: "John Doe",
        },
      },
    })
    expect(response.body.recentMoviments[0].accountMemberId).toBeUndefined()
    expect(response.body.recentMoviments[1]).toMatchObject({
      description: "Aluguel",
      transactionType: "EXPENSE",
      expenseKind: "FIXED",
      accountMember: {
        user: {
          name: "John Doe",
        },
      },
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

  afterAll(async () => {
    await app.close()
  })
})
