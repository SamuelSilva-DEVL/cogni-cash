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

describe("Fetch List Goals (e2e)", () => {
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

  test("[GET] /goals", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: "1Mn0o@example.com",
    })

    const otherSetup = await createTitularWithWhitelabel(prisma, {
      email: "jane@example.com",
    })

    const accessToken = signAccessToken(jwt, setup)

    await prisma.goal.createMany({
      data: [
        {
          title: "Goal 1",
          targetAmount: 1000.0,
          currentAmount: 0.0,
          deadline: new Date("2024-12-31T23:59:59Z"),
          accountId: setup.account.id,
          slug: "goal-1",
        },
        {
          title: "Goal 2",
          targetAmount: 2000.0,
          currentAmount: 500.0,
          deadline: new Date("2024-11-30T23:59:59Z"),
          accountId: setup.account.id,
          slug: "goal-2",
        },
        {
          title: "Other Account Goal",
          targetAmount: 3000.0,
          currentAmount: 800.0,
          deadline: new Date("2024-10-31T23:59:59Z"),
          accountId: otherSetup.account.id,
          slug: "other-account-goal",
        },
      ],
    })

    const response = await request(app.getHttpServer())
      .get("/goals")
      .set("Authorization", `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      goals: [
        expect.objectContaining({ title: "Goal 1" }),
        expect.objectContaining({ title: "Goal 2" }),
      ],
    })
    expect(response.body.goals).toHaveLength(2)
  })

  test("[GET] /goals/goal/:id", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: "goal-by-id@example.com",
    })

    const otherSetup = await createTitularWithWhitelabel(prisma, {
      email: "goal-by-id-other@example.com",
    })

    const accessToken = signAccessToken(jwt, setup)

    const goal = await prisma.goal.create({
      data: {
        title: "Viagem",
        targetAmount: 1500,
        currentAmount: 200,
        deadline: new Date("2026-12-31T23:59:59Z"),
        accountId: setup.account.id,
        slug: "viagem",
      },
    })

    const otherGoal = await prisma.goal.create({
      data: {
        title: "Outra conta",
        targetAmount: 800,
        currentAmount: 0,
        accountId: otherSetup.account.id,
        slug: "outra-conta",
      },
    })

    const response = await request(app.getHttpServer())
      .get(`/goals/goal/${goal.id}`)
      .set("Authorization", `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body.goal).toEqual(
      expect.objectContaining({
        id: goal.id,
        title: "Viagem",
      }),
    )
    expect(response.body.goal.contributions).toBeUndefined()
    expect(response.body.history).toEqual([
      expect.objectContaining({
        amount: 200,
        value: 200,
      }),
    ])

    const otherAccountResponse = await request(app.getHttpServer())
      .get(`/goals/goal/${otherGoal.id}`)
      .set("Authorization", `Bearer ${accessToken}`)

    expect(otherAccountResponse.statusCode).toBe(404)

    const missingResponse = await request(app.getHttpServer())
      .get("/goals/goal/00000000-0000-0000-0000-000000000000")
      .set("Authorization", `Bearer ${accessToken}`)

    expect(missingResponse.statusCode).toBe(404)
  })

  afterAll(async () => {
    await app.close()
  })
})
