import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaService } from "./prisma/prisma.service";
import { CreateUserController } from "./controllers/user/create-user.controller";
import { envSchema } from "./env";
import { AuthModule } from "./auth/auth.module";
import { AuthenticateController } from "./controllers/auth/authenticate.controller";
import { CreateGoalController } from "./controllers/goals/create-goal.controller";
import { FetchListGoalsController } from "./controllers/goals/fetch-list-goals.controller";
import { ManageGoalByIdController } from "./controllers/goals/manage-goal-by-id.controller";
import { AddGoalContributionController } from "./controllers/goals/add-goal-contribution.controller";
import { CreateTransactionController } from "./controllers/transaction/create-transaction.controller";
import { DeleteTransactionController } from "./controllers/transaction/delete-transaction.controller";
import { FetchTransactionsByTypeController } from "./controllers/transaction/fetch-transactions-by-type.controller";
import { CreateCategoryController } from "./controllers/categories/create-category.controller";
import { ListCategoriesController } from "./controllers/categories/list-categories.controller";
import {
  AcceptInviteController,
  InviteMemberController,
  ListMembersController,
  RemoveMemberController,
  UpdateMemberController,
} from "./controllers/accounts/account-members.controller";
import { ListBudgetsController } from "./controllers/budgets/list-budgets.controller";
import { CreateBudgetController } from "./controllers/budgets/create-budget.controller";
import { UpdateBudgetController } from "./controllers/budgets/update-budget.controller";
import { DeleteBudgetController } from "./controllers/budgets/delete-budget.controller";
import { AskAnalystController } from "./controllers/analyst/ask-analyst.controller";
import { FetchAnalystSnapshotController } from "./controllers/analyst/fetch-analyst-snapshot.controller";
import { AccountContextService } from "./services/account-context.service";
import { AnalystLlmClient } from "./services/analyst/analyst-llm.client";
import { AnalystService } from "./services/analyst/analyst.service";
import { BudgetQueryService } from "./services/budget-query.service";
import { RolesGuard } from "./auth/roles.guard";
import { ScheduleModule } from "@nestjs/schedule";
import { GetMonthDataService } from "./services/metrics/get-month-data";
import { GetInstallmentChartService } from "./services/metrics/get-installment-chart";
import { EnsureRecurringTransactionsService } from "./services/recurring/ensure-recurring-transactions.service";
import { SnapshotService } from "./services/metrics/snapshot.service";
import { MonthlySummaryController } from "./controllers/metrics/monthly-summary-controller";
import { InstallmentChartController } from "./controllers/metrics/installment-chart.controller";
import { UpdateTransactionController } from "./controllers/transaction/update-transaction.controller";
import { FetchTransactionsController } from "./controllers/transaction/fetch-transactions.controller";
import { FetchFinancialHealthController } from "./controllers/financial-health/fetch-financial-health.controller";
import { FinancialHealthService } from "./services/financial-health/financial-health.service";

@Module({
  imports: [
    ConfigModule.forRoot({
      validate: (env) => envSchema.parse(env),
      isGlobal: true,
    }),
    AuthModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [
    CreateUserController,
    AuthenticateController,
    CreateGoalController,
    FetchListGoalsController,
    ManageGoalByIdController,
    AddGoalContributionController,
    CreateTransactionController,
    DeleteTransactionController,
    UpdateTransactionController,
    FetchTransactionsByTypeController,
    FetchTransactionsController,
    CreateCategoryController,
    ListCategoriesController,
    ListBudgetsController,
    CreateBudgetController,
    UpdateBudgetController,
    DeleteBudgetController,
    InviteMemberController,
    AcceptInviteController,
    ListMembersController,
    UpdateMemberController,
    RemoveMemberController,
    FetchAnalystSnapshotController,
    AskAnalystController,
    MonthlySummaryController,
    InstallmentChartController,
    FetchFinancialHealthController,
  ],
  providers: [
    PrismaService,
    AccountContextService,
    BudgetQueryService,
    RolesGuard,
    AnalystLlmClient,
    AnalystService,
    GetMonthDataService,
    GetInstallmentChartService,
    EnsureRecurringTransactionsService,
    SnapshotService,
    FinancialHealthService,
  ],
})
export class AppModule {}
