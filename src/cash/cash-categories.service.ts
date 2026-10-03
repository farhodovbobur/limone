import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, FindOptionsWhere, Repository } from 'typeorm';
import { NamedReferenceService } from '../shared/named-reference.service';
import { CashCategory } from './entities/cash-category.entity';

@Injectable()
export class CashCategoriesService extends NamedReferenceService<CashCategory> {
  constructor(
    @InjectRepository(CashCategory)
    repo: Repository<CashCategory>,
  ) {
    super(repo, 'Cash category', { direction: 'ASC', name: 'ASC' });
  }

  protected uniqueScope(
    row: DeepPartial<CashCategory>,
  ): FindOptionsWhere<CashCategory> {
    return { name: row.name, direction: row.direction };
  }
}
