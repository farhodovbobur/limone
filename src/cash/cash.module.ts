import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExchangeRatesModule } from '../exchange-rates/exchange-rates.module';
import { CashAccountsController } from './cash-accounts.controller';
import { CashAccountsService } from './cash-accounts.service';
import { CashCategoriesController } from './cash-categories.controller';
import { CashCategoriesService } from './cash-categories.service';
import { CashLedgerService } from './cash-ledger.service';
import { CashReportController } from './cash-report.controller';
import { CashReportService } from './cash-report.service';
import { CashTransactionsController } from './cash-transactions.controller';
import { CashTransactionsService } from './cash-transactions.service';
import { CashAccountBalance } from './entities/cash-account-balance.entity';
import { CashAccount } from './entities/cash-account.entity';
import { CashCategory } from './entities/cash-category.entity';
import { CashTransaction } from './entities/cash-transaction.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CashAccount,
      CashCategory,
      CashTransaction,
      CashAccountBalance,
    ]),
    ExchangeRatesModule,
  ],
  controllers: [
    CashAccountsController,
    CashCategoriesController,
    CashTransactionsController,
    CashReportController,
  ],
  providers: [
    CashAccountsService,
    CashCategoriesService,
    CashTransactionsService,
    CashLedgerService,
    CashReportService,
  ],
  exports: [CashAccountsService, CashCategoriesService, CashLedgerService],
})
export class CashModule {}
