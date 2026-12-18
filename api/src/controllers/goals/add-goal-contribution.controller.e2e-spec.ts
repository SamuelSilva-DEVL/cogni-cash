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

describe("Add Goal Contribution (e2e)", () => {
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

  test("[POST] /goals/goal/:id/contributions groups history by month", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: "goal-contribution@example.com",
    })

    const otherSetup = await createTitularWithWhitelabel(prisma, {
      email: "goal-contribution-other@example.com",
    })

    const accessToken = signAccessToken(jwt, setup)

    const goal = await prisma.goal.create({
      data: {
        title: "Casa",
        targetAmount: 20000,
        currentAmount: 1000,
        accountId: setup.account.id,
        slug: "casa-aporte",
        createdAt: new Date("2026-01-15T15:00:00.000Z"),
      },
    })

    const otherGoal = await prisma.goal.create({
      data: {
        title: "Meta alheia",
        targetAmount: 500,
        currentAmount: 100,
        accountId: otherSetup.account.id,
        slug: "meta-alheia-aporte",
      },
    })

    const january = await request(app.getHttpServer())
      .post(`/goals/goal/${goal.id}/contributions`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ amount: 200, date: "2026-01-20" })

    expect(january.statusCode).toBe(201)
    expect(january.body).toEqual({
      message: "Valor adicionado à meta com sucesso",
    })

    const march = await request(app.getHttpServer())
      .post(`/goals/goal/${goal.id}/contributions`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ amount: 300, date: "2026-03-10" })

    expect(march.statusCode).toBe(201)

    const sameMonth = await request(app.getHttpServer())
      .post(`/goals/goal/${goal.id}/contributions`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ amount: 50, date: "2026-03-28" })

    expect(sameMonth.statusCode).toBe(201)

    const detail = await request(app.getHttpServer())
      .get(`/goals/goal/${goal.id}`)
      .set("Authorization", `Bearer ${accessToken}`)

    expect(detail.statusCode).toBe(200)
    expect(Number(detail.body.goal.currentAmount)).toBe(1550)
    expect(detail.body.history).toEqual([
      { date: "2026-01-01", year: 2026, month: "Jan", amount: 1200, value: 1200 },
      { date: "2026-03-01", year: 2026, month: "Mar", amount: 350, value: 1550 },
    ])

    const otherAccountResponse = await request(app.getHttpServer())
      .post(`/goals/goal/${otherGoal.id}/contributions`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ amount: 10, date: "2026-04-01" })

    expect(otherAccountResponse.statusCode).toBe(404)

    const invalidResponse = await request(app.getHttpServer())
      .post(`/goals/goal/${goal.id}/contributions`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ amount: 0, date: "2026-04-01" })

    expect(invalidResponse.statusCode).toBe(400)
  })

  afterAll(async () => {
    await app.close()
  })
})