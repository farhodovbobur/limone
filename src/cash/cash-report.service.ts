import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Currency } from '../shared/enums/currency.enum';
import { CashDirection } from './cash-direction.enum';
import { CashTransaction } from './entities/cash-transaction.entity';

export interface DailyCashLine {
  categoryId: number | null;
  categoryName: string | null;
  amount: string;
}

export interface DailyCashAccount {
  accountId: number;
  name: string;
  currency: Currency;
  opening: string;
  in: DailyCashLine[];
  out: DailyCashLine[];
  totalIn: string;
  totalOut: string;
  closing: string;
}

export interface DailyCashReport {
  date: string;
  accounts: DailyCashAccount[];
}

interface ScopeRow {
  id: number;
  name: string;
  currency: Currency;
}

interface SumRow {
  account_id: number;
  amount: string;
}

interface DayRow {
  account_id: number;
  direction: CashDirection;
  category_id: number | null;
  category_name: string | null;
  amount: string;
}

const SIGNED = `SUM(CASE WHEN direction = 'IN' THEN amount ELSE -amount END)`;

const lineOf = (row: DayRow): DailyCashLine => ({
  categoryId: row.category_id,
  categoryName: row.category_name,
  amount: row.amount,
});

const totalOf = (rows: DayRow[]): string =>
  rows.reduce((sum, row) => sum + Number(row.amount), 0).toFixed(2);

@Injectable()
export class CashReportService {
  constructor(
    @InjectRepository(CashTransaction)
    private readonly repo: Repository<CashTransaction>,
  ) {}

  async daily(date: string, accountId?: number): Promise<DailyCashReport> {
    const scope = await this.scope(accountId);
    if (scope.length === 0) {
      return { date, accounts: [] };
    }

    const ids = scope.map((row) => row.id);
    const [opening, closing, dayRows] = await Promise.all([
      this.sums(ids, 'date < $2', date),
      this.sums(ids, 'date <= $2', date),
      this.dayRows(ids, date),
    ]);

    const accounts = scope.map((account) => {
      const mine = dayRows.filter((row) => row.account_id === account.id);
      const takenIn = mine.filter((row) => row.direction === CashDirection.IN);
      const paidOut = mine.filter((row) => row.direction === CashDirection.OUT);

      return {
        accountId: account.id,
        name: account.name,
        currency: account.currency,
        opening: opening.get(account.id) ?? '0.00',
        in: takenIn.map(lineOf),
        out: paidOut.map(lineOf),
        totalIn: totalOf(takenIn),
        totalOut: totalOf(paidOut),
        closing: closing.get(account.id) ?? '0.00',
      };
    });

    return { date, accounts };
  }

  private async scope(accountId?: number): Promise<ScopeRow[]> {
    const rows: ScopeRow[] = await this.repo.manager.query(
      `SELECT a.id, a.name, a.currency
         FROM cash_accounts a
         LEFT JOIN cash_account_balances b ON b.account_id = a.id
        WHERE ($1::int IS NULL OR a.id = $1)
          AND (a.is_active OR COALESCE(b.amount, 0) <> 0)
        ORDER BY a.sort_order, a.name`,
      [accountId ?? null],
    );
    return rows;
  }

  private async sums(
    ids: number[],
    when: string,
    date: string,
  ): Promise<Map<number, string>> {
    const rows: SumRow[] = await this.repo.manager.query(
      `SELECT account_id, ${SIGNED} AS amount
         FROM cash_transactions
        WHERE account_id = ANY($1) AND ${when}
        GROUP BY account_id`,
      [ids, date],
    );
    return new Map(rows.map((row) => [row.account_id, row.amount]));
  }

  private async dayRows(ids: number[], date: string): Promise<DayRow[]> {
    const rows: DayRow[] = await this.repo.manager.query(
      `SELECT t.account_id, t.direction, t.category_id,
              c.name AS category_name, SUM(t.amount) AS amount
         FROM cash_transactions t
         LEFT JOIN cash_categories c ON c.id = t.category_id
        WHERE t.account_id = ANY($1) AND t.date = $2
        GROUP BY t.account_id, t.direction, t.category_id, c.name
        ORDER BY c.name NULLS LAST`,
      [ids, date],
    );
    return rows;
  }
}
