import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NamedReferenceService } from '../shared/named-reference.service';
import { CashAccountBalance } from './entities/cash-account-balance.entity';
import { CashAccount } from './entities/cash-account.entity';

export type CashAccountWithBalance = CashAccount & { balance: string };

@Injectable()
export class CashAccountsService extends NamedReferenceService<CashAccount> {
  constructor(
    @InjectRepository(CashAccount)
    repo: Repository<CashAccount>,
    @InjectRepository(CashAccountBalance)
    private readonly balances: Repository<CashAccountBalance>,
  ) {
    super(repo, 'Cash account', { sortOrder: 'ASC', name: 'ASC' });
  }

  async findAllWithBalances(
    includeInactive = false,
  ): Promise<CashAccountWithBalance[]> {
    const accounts = await this.findAll(includeInactive);
    const held = new Map(
      (await this.balances.find()).map((row) => [row.accountId, row.amount]),
    );
    return accounts.map((account) => ({
      ...account,
      balance: held.get(account.id) ?? '0.00',
    }));
  }
}
