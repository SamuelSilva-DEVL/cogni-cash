import { AppModule } from "@/app.module";
import { PrismaService } from "@/prisma/prisma.service";
import { getCurrentYearMonth } from "@/utils/timezone-date";
import { INestApplication } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import request from "supertest";
import {
  createTitularWithWhitelabel,
  signAccessToken,
} from "../../../test/helpers/e2e-whitelabel";

function iso(year: number, month: number, day: number) {
  const paddedMonth = String(month).padStart(2, "0");
  const paddedDay = String(day).padStart(2, "0");
  return `${year}-${paddedMonth}-${paddedDay}T12:00:00.000Z`;
}

describe("Installment chart (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwt: JwtService;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL environment variable is not set");
    }

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    prisma = moduleRef.get(PrismaService);
    jwt = moduleRef.get(JwtService);

    await app.init();
  });

  test("[GET] /metrics/installments-chart", async () => {
    const { year } = getCurrentYearMonth();
    const setup = await createTitularWithWhitelabel(prisma, {
      email: `installments-chart-${Date.now()}@example.com`,
    });
    const accessToken = signAccessToken(jwt, setup);

    await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Notebook",
        amount: 1000,
        date: iso(year, 1, 15),
        type: "EXPENSE",
        expenseKind: "INSTALLMENT",
        installmentStartsAt: iso(year, 1, 15),
        installmentEndsAt: iso(year, 3, 15),
      })
      .expect(201);

    await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Geladeira",
        amount: 200,
        date: iso(year, 2, 10),
        type: "EXPENSE",
        expenseKind: "INSTALLMENT",
        installmentStartsAt: iso(year, 2, 10),
        installmentEndsAt: iso(year, 2, 10),
      })
      .expect(201);

    const response = await request(app.getHttpServer())
      .get("/metrics/installments-chart")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body.year).toBe(year);
    expect(response.body.years).toContain(year);
    expect(response.body.months).toHaveLength(12);
    expect(response.body.months[0]).toMatchObject({
      year,
      month: 1,
      periodo: "Janeiro",
      total: 333.33,
      count: 1,
    });
    expect(response.body.months[0].installments).toEqual([
      expect.objectContaining({
        description: "Notebook",
        amount: 333.33,
        currentInstallment: 1,
        installmentCount: 3,
      }),
    ]);
    expect(response.body.months[1]).toMatchObject({
      month: 2,
      periodo: "Fevereiro",
      total: 533.33,
      count: 2,
    });
    expect(response.body.months[1].installments).toEqual([
      expect.objectContaining({
        description: "Geladeira",
        amount: 200,
        currentInstallment: 1,
        installmentCount: 1,
      }),
      expect.objectContaining({
        description: "Notebook",
        amount: 333.33,
        currentInstallment: 2,
        installmentCount: 3,
      }),
    ]);
    expect(response.body.months[2]).toMatchObject({
      total: 333.33,
      count: 1,
    });
    expect(response.body.months[3]).toMatchObject({
      total: 0,
      count: 0,
      installments: [],
    });

    const previousYear = await request(app.getHttpServer())
      .get("/metrics/installments-chart")
      .query({ year: year - 1 })
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);

    expect(previousYear.body.year).toBe(year - 1);
    expect(previousYear.body.months.every((month: { count: number }) => month.count === 0)).toBe(true);
    expect(previousYear.body.years).toEqual(
      expect.arrayContaining([year - 1, year]),
    );

    await request(app.getHttpServer())
      .get("/metrics/installments-chart")
      .query({ year: "abc" })
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .post("/transactions")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        description: "Curso",
        amount: 90,
        date: iso(year, 2, 3),
        type: "EXPENSE",
        expenseKind: "INSTALLMENT",
        installmentStartsAt: iso(year, 2, 3),
        installmentEndsAt: iso(year, 2, 3),
      })
      .expect(201);

    const ranged = await request(app.getHttpServer())
      .get("/metrics/installments-chart")
      .query({
        dateFrom: `${year}-02-10`,
        dateTo: `${year}-02-20`,
      })
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);

    expect(ranged.body.months).toHaveLength(1);
    expect(ranged.body.months[0]).toMatchObject({
      year,
      month: 2,
      total: 623.33,
      count: 3,
    });
  });

  test("[GET] /metrics/installments-chart returns 401 without token", async () => {
    const response = await request(app.getHttpServer()).get(
      "/metrics/installments-chart",
    );

    expect(response.statusCode).toBe(401);
  });

  afterAll(async () => {
    await app.close();
  });
});
