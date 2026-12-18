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

describe("Create Goal (e2e)", () => {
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

  test("[POST] /goals", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: "1Mn0o@example.com",
    })

    const accessToken = signAccessToken(jwt, setup)

    const response = await request(app.getHttpServer())
      .post("/goals")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        title: "New Goal",
        targetAmount: 1000.0,
        currentAmount: 0.0,
        deadline: "2024-12-31T23:59:59Z",
      })

    expect(response.statusCode).toBe(201)

    const createdGoal = await prisma.goal.findFirst({
      where: {
        slug: "new-goal",
        accountId: setup.account.id,
      },
    })

    expect(createdGoal).toBeTruthy()

    const contributions = await prisma.goalContribution.findMany({
      where: { goalId: createdGoal?.id },
    })

    expect(contributions).toHaveLength(0)
  })

  test("[POST] /goals stores the opening balance as the first history record", async () => {
    const setup = await createTitularWithWhitelabel(prisma, {
      email: "goal-opening@example.com",
    })

    const accessToken = signAccessToken(jwt, setup)

    const response = await request(app.getHttpServer())
      .post("/goals")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        title: "Reserva inicial",
        targetAmount: 5000,
        currentAmount: 800,
        deadline: "2026-12-31T23:59:59Z",
      })

    expect(response.statusCode).toBe(201)

    const createdGoal = await prisma.goal.findFirst({
      where: {
        slug: "reserva-inicial",
        accountId: setup.account.id,
      },
      include: { contributions: true },
    })

    expect(Number(createdGoal?.currentAmount)).toBe(800)
    expect(createdGoal?.contributions).toHaveLength(1)
    expect(Number(createdGoal?.contributions[0]?.amount)).toBe(800)
  })

  afterAll(async () => {
    await app.close()
  })
})
