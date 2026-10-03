import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, FindOptionsWhere, Repository } from 'typeorm';
import { NamedReferenceService } from '../shared/named-reference.service';
import { Customer } from './entities/customer.entity';

@Injectable()
export class CustomersService extends NamedReferenceService<Customer> {
  constructor(
    @InjectRepository(Customer)
    repo: Repository<Customer>,
  ) {
    super(repo, 'Customer', { name: 'ASC', id: 'ASC' });
  }

  protected uniqueScope(
    row: DeepPartial<Customer>,
  ): FindOptionsWhere<Customer> | null {
    return row.phone ? { phone: row.phone } : null;
  }

  protected duplicateMessage(): string {
    return 'Another customer already has this phone number';
  }
}
