import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ExchangeRatesService } from '../exchange-rates/exchange-rates.service';
import { isUniqueViolation } from '../shared/db-errors';
import { nextDocumentNumber } from '../shared/document-number';
import { Currency } from '../shared/enums/currency.enum';
import { round2 } from '../shared/money';
import { CashDirection } from './cash-direction.enum';
import { CashRefType } from './cash-ref-type.enum';
import { CashAccountBalance } from './entities/cash-account-balance.entity';
import { CashAccount } from './entities/cash-account.entity';
import { CashCategory } from './entities/cash-category.entity';
import { CashTransaction } from './entities/cash-transaction.entity';

const LOCK_NAMESPACE = 4243;

export interface CashEntryInput {
  accountId: number;
  date: string;
  direction: CashDirection;
  amount: number;
  categoryId?: number | null;
  refType?: CashRefType | null;
  refId?: number | null;
  transferId?: string | null;
  reversesTransactionId?: number | null;
  clientRef?: string | null;
  note?: string | null;
}

export interface TransferInput {
  fromAccountId: number;
  toAccountId: number;
  date: string;
  amount: number;
  clientRef?: string | null;
  note?: string | null;
}

export interface PostedEntry {
  transaction: CashTransaction;
  replayed: boolean;
}

export interface PostedTransfer {
  from: CashTransaction;
  to: CashTransaction;
  replayed: boolean;
}

const opposite = (direction: CashDirection): CashDirection =>
  direction === CashDirection.IN ? CashDirection.OUT : CashDirection.IN;

@Injectable()
export class CashLedgerService {
  constructor(
    @InjectRepository(CashTransaction)
    private readonly transactions: Repository<CashTransaction>,
    private readonly rates: ExchangeRatesService,
    private readonly dataSource: DataSource,
  ) {}

  async post(
    input: CashEntryInput,
    createdBy: number,
    em?: EntityManager,
  ): Promise<PostedEntry> {
    if (em) {
      return this.writeOnce(em, input, createdBy);
    }

    try {
      return await this.dataSource.transaction((tx) =>
        this.writeOnce(tx, input, createdBy),
      );
    } catch (error) {
      if (input.clientRef && isUniqueViolation(error)) {
        const replayed = await this.replay(this.transactions.manager, input);
        if (replayed) {
          return replayed;
        }
      }
      throw error;
    }
  }

  async reverse(
    id: number,
    input: { date: string; note?: string | null },
    createdBy: number,
  ): Promise<PostedEntry> {
    try {
      return await this.dataSource.transaction(async (tx) => {
        const original = await tx.findOne(CashTransaction, { where: { id } });
        if (!original) {
          throw new NotFoundException('Cash entry not found');
        }
        if (original.reversesTransactionId !== null) {
          throw new ConflictException(
            `${original.number} is itself a reversal — write a new entry instead of reversing it`,
          );
        }
        const already = await tx.findOne(CashTransaction, {
          where: { reversesTransactionId: id },
        });
        if (already) {
          throw new ConflictException(
            `${original.number} was already taken back by ${already.number}`,
          );
        }

        return this.post(
          {
            accountId: original.accountId,
            date: input.date,
            direction: opposite(original.direction),
            amount: Number(original.amount),
            categoryId: original.categoryId,
            refType: original.refType,
            refId: original.refId,
            reversesTransactionId: original.id,
            note: input.note ?? null,
          },
          createdBy,
          tx,
        );
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('That entry was already taken back');
      }
      throw error;
    }
  }

  async transfer(
    input: TransferInput,
    createdBy: number,
  ): Promise<PostedTransfer> {
    if (input.fromAccountId === input.toAccountId) {
      throw new BadRequestException('A transfer needs two different accounts');
    }

    return this.dataSource.transaction(async (tx) => {
      if (input.clientRef) {
        const existing = await tx.findOne(CashTransaction, {
          where: { clientRef: input.clientRef },
        });
        if (existing) {
          return this.replayTransfer(tx, existing, input);
        }
      }

      const from = await this.requireAccount(tx, input.fromAccountId);
      const to = await this.requireAccount(tx, input.toAccountId);
      if (from.currency !== to.currency) {
        throw new BadRequestException(
          `A transfer moves money between accounts of one currency — ${from.name} holds ${from.currency}, ${to.name} holds ${to.currency}`,
        );
      }

      await this.lockAccounts(tx, [from.id, to.id]);
      const transferId = randomUUID();
      const shared = {
        date: input.date,
        amount: input.amount,
        refType: CashRefType.TRANSFER,
        transferId,
        note: input.note ?? null,
      };

      const out = await this.post(
        {
          ...shared,
          accountId: from.id,
          direction: CashDirection.OUT,
          clientRef: input.clientRef ?? null,
        },
        createdBy,
        tx,
      );
      const into = await this.post(
        { ...shared, accountId: to.id, direction: CashDirection.IN },
        createdBy,
        tx,
      );

      return { from: out.transaction, to: into.transaction, replayed: false };
    });
  }

  async balanceOf(em: EntityManager, accountId: number): Promise<number> {
    const row = await em.findOne(CashAccountBalance, { where: { accountId } });
    return row ? Number(row.amount) : 0;
  }

  balances(): Promise<CashAccountBalance[]> {
    return this.transactions.manager.find(CashAccountBalance);
  }

  private async writeOnce(
    em: EntityManager,
    input: CashEntryInput,
    createdBy: number,
  ): Promise<PostedEntry> {
    if (input.clientRef) {
      const replayed = await this.replay(em, input);
      if (replayed) {
        return replayed;
      }
    }
    return this.write(em, input, createdBy);
  }

  private async replay(
    em: EntityManager,
    input: CashEntryInput,
  ): Promise<PostedEntry | null> {
    const existing = await em.findOne(CashTransaction, {
      where: { clientRef: input.clientRef! },
    });
    if (!existing) {
      return null;
    }
    const same =
      existing.accountId === input.accountId &&
      existing.date === input.date &&
      existing.direction === input.direction &&
      Number(existing.amount) === input.amount;
    if (!same) {
      throw new ConflictException(
        `Reference ${input.clientRef} already belongs to ${existing.number}, which is not this entry`,
      );
    }
    return { transaction: existing, replayed: true };
  }

  private async write(
    em: EntityManager,
    input: CashEntryInput,
    createdBy: number,
  ): Promise<PostedEntry> {
    await this.lockAccounts(em, [input.accountId]);

    const account = await this.requireAccount(em, input.accountId);
    const category = await this.requireCategory(em, input);
    const delta =
      input.direction === CashDirection.IN ? input.amount : -input.amount;
    const before = await this.balanceOf(em, account.id);
    if (round2(before + delta) < 0) {
      throw new ConflictException(
        `Cash would go negative — ${account.name} holds ${before}, this entry takes ${input.amount}`,
      );
    }

    const transaction = await em.save(
      em.create(CashTransaction, {
        number: await nextDocumentNumber(em, 'CASH', input.date),
        accountId: account.id,
        date: input.date,
        direction: input.direction,
        amount: input.amount.toFixed(2),
        currency: account.currency,
        rate: await this.rateFor(account, input.date),
        categoryId: category?.id ?? null,
        refType: input.refType ?? CashRefType.MANUAL,
        refId: input.refId ?? null,
        transferId: input.transferId ?? null,
        reversesTransactionId: input.reversesTransactionId ?? null,
        clientRef: input.clientRef ?? null,
        note: input.note ?? null,
        createdBy,
      }),
    );

    await this.addToBalance(em, account.id, delta);
    return { transaction, replayed: false };
  }

  private async rateFor(
    account: CashAccount,
    date: string,
  ): Promise<string | null> {
    if (account.currency === Currency.UZS) {
      return null;
    }
    return (await this.rates.findEffectiveOrNull(date))?.rate ?? null;
  }

  private async addToBalance(
    em: EntityManager,
    accountId: number,
    delta: number,
  ): Promise<void> {
    await em.query(
      `INSERT INTO cash_account_balances (account_id, amount, created_at, updated_at)
            VALUES ($1, $2, now(), now())
       ON CONFLICT (account_id) DO UPDATE
          SET amount = cash_account_balances.amount + EXCLUDED.amount,
              updated_at = now()`,
      [accountId, delta.toFixed(2)],
    );
  }

  private async requireAccount(
    em: EntityManager,
    id: number,
  ): Promise<CashAccount> {
    const account = await em.findOne(CashAccount, { where: { id } });
    if (!account) {
      throw new NotFoundException(`Cash account ${id} not found`);
    }
    if (!account.isActive) {
      throw new ConflictException(`${account.name} is closed`);
    }
    return account;
  }

  private async requireCategory(
    em: EntityManager,
    input: CashEntryInput,
  ): Promise<CashCategory | null> {
    if (input.categoryId === undefined || input.categoryId === null) {
      if (input.refType === CashRefType.TRANSFER) {
        return null;
      }
      throw new BadRequestException(
        'A cash entry names the category the money belongs to',
      );
    }

    const category = await em.findOne(CashCategory, {
      where: { id: input.categoryId },
    });
    if (!category) {
      throw new NotFoundException(
        `Cash category ${input.categoryId} not found`,
      );
    }
    if (!category.isActive) {
      throw new ConflictException(`${category.name} is retired`);
    }
    if (
      input.reversesTransactionId == null &&
      category.direction !== input.direction
    ) {
      throw new BadRequestException(
        `${category.name} records money going ${category.direction}, this entry goes ${input.direction}`,
      );
    }
    return category;
  }

  private async replayTransfer(
    em: EntityManager,
    existing: CashTransaction,
    input: TransferInput,
  ): Promise<PostedTransfer> {
    const pair = existing.transferId
      ? await em.find(CashTransaction, {
          where: { transferId: existing.transferId },
          order: { id: 'ASC' },
        })
      : [];
    const out = pair.find((row) => row.direction === CashDirection.OUT);
    const into = pair.find((row) => row.direction === CashDirection.IN);

    if (
      !out ||
      !into ||
      out.accountId !== input.fromAccountId ||
      into.accountId !== input.toAccountId ||
      out.date !== input.date ||
      Number(out.amount) !== input.amount
    ) {
      throw new ConflictException(
        `Reference ${input.clientRef} already belongs to ${existing.number}, which is not this transfer`,
      );
    }
    return { from: out, to: into, replayed: true };
  }

  private async lockAccounts(
    em: EntityManager,
    accountIds: number[],
  ): Promise<void> {
    const ids = [...new Set(accountIds)].sort((a, b) => a - b);
    for (const id of ids) {
      await em.query('SELECT pg_advisory_xact_lock($1, $2)', [
        LOCK_NAMESPACE,
        id,
      ]);
    }
  }
}
