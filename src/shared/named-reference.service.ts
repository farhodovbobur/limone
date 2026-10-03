import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  DeepPartial,
  FindOptionsOrder,
  FindOptionsWhere,
  Not,
  QueryDeepPartialEntity,
  Repository,
} from 'typeorm';
import { rethrowAsConflict } from './db-errors';

export interface NamedRow {
  id: number;
  name: string;
  isActive: boolean;
}

export abstract class NamedReferenceService<T extends NamedRow> {
  protected constructor(
    protected readonly repo: Repository<T>,
    protected readonly label: string,
    protected readonly order: FindOptionsOrder<T>,
  ) {}

  findAll(includeInactive = false): Promise<T[]> {
    return this.repo.find({
      where: includeInactive ? {} : ({ isActive: true } as FindOptionsWhere<T>),
      order: this.order,
    });
  }

  async findOne(id: number): Promise<T> {
    const row = await this.repo.findOneBy({ id } as FindOptionsWhere<T>);
    if (!row) {
      throw new NotFoundException(`${this.label} not found`);
    }
    return row;
  }

  async create(dto: DeepPartial<T>): Promise<T> {
    await this.assertNameFree(dto);
    try {
      return await this.repo.save(this.repo.create(dto));
    } catch (error) {
      rethrowAsConflict(error, `${this.label} already exists`);
    }
  }

  async update(id: number, dto: DeepPartial<T>): Promise<T> {
    const current = await this.findOne(id);
    if (Object.keys(dto).length === 0) {
      return current;
    }
    await this.assertNameFree({ ...current, ...dto }, id);
    try {
      await this.repo.update(id, dto as QueryDeepPartialEntity<T>);
    } catch (error) {
      rethrowAsConflict(error, `${this.label} already exists`);
    }
    return this.findOne(id);
  }

  protected uniqueScope(row: DeepPartial<T>): FindOptionsWhere<T> | null {
    return { name: row.name } as FindOptionsWhere<T>;
  }

  protected duplicateMessage(): string {
    return `${this.label} name already in use`;
  }

  private async assertNameFree(
    row: DeepPartial<T>,
    exceptId?: number,
  ): Promise<void> {
    const where = this.uniqueScope(row);
    if (where === null) {
      return;
    }
    if (exceptId !== undefined) {
      Object.assign(where, { id: Not(exceptId) });
    }
    if (await this.repo.existsBy(where)) {
      throw new ConflictException(this.duplicateMessage());
    }
  }
}
