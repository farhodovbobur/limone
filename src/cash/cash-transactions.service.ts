import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CashDirection } from './cash-direction.enum';
import { CashTransaction } from './entities/cash-transaction.entity';

export interface CashTransactionFilter {
  accountId?: number;
  categoryId?: number;
  direction?: CashDirection;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

@Injectable()
export class CashTransactionsService {
  constructor(
    @InjectRepository(CashTransaction)
    private readonly repo: Repository<CashTransaction>,
  ) {}

  async list(
    filter: CashTransactionFilter,
  ): Promise<{ rows: CashTransaction[]; total: number }> {
    const qb = this.repo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.account', 'account')
      .leftJoinAndSelect('t.category', 'category')
      .orderBy('t.date', 'DESC')
      .addOrderBy('t.id', 'DESC');

    if (filter.accountId !== undefined) {
      qb.andWhere('t.account_id = :accountId', { accountId: filter.accountId });
    }
    if (filter.categoryId !== undefined) {
      qb.andWhere('t.category_id = :categoryId', {
        categoryId: filter.categoryId,
      });
    }
    if (filter.direction !== undefined) {
      qb.andWhere('t.direction = :direction', { direction: filter.direction });
    }
    if (filter.from !== undefined) {
      qb.andWhere('t.date >= :from', { from: filter.from });
    }
    if (filter.to !== undefined) {
      qb.andWhere('t.date <= :to', { to: filter.to });
    }

    const [rows, total] = await qb
      .take(Math.min(Math.max(filter.limit ?? 50, 1), 200))
      .skip(Math.max(filter.offset ?? 0, 0))
      .getManyAndCount();

    return { rows, total };
  }

  async findOne(id: number): Promise<CashTransaction> {
    const row = await this.repo.findOne({
      where: { id },
      relations: { account: true, category: true },
    });
    if (!row) {
      throw new NotFoundException('Cash entry not found');
    }
    return row;
  }
}
