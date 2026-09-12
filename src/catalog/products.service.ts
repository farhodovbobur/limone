import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, FindOptionsWhere, Not, Repository } from 'typeorm';
import { DEFAULT_LOCALE, Translations } from '../shared/i18n/locales';
import { Brand } from './entities/brand.entity';
import { ProductCategory } from './entities/product-category.entity';
import { Product } from './entities/product.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { rethrowAsConflict } from '../shared/db-errors';

export type ProductListRow = Product & { variantCount: number };

export interface ProductFilter {
  includeInactive?: boolean;
  categoryId?: number;
  brandId?: number;
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly repo: Repository<Product>,
    @InjectRepository(ProductCategory)
    private readonly categories: Repository<ProductCategory>,
    @InjectRepository(Brand)
    private readonly brands: Repository<Brand>,
    @InjectRepository(ProductVariant)
    private readonly variants: Repository<ProductVariant>,
  ) {}

  async findAll(filter: ProductFilter = {}): Promise<ProductListRow[]> {
    const where: FindOptionsWhere<Product> = {};
    if (!filter.includeInactive) {
      where.isActive = true;
    }
    if (filter.categoryId !== undefined) {
      where.categoryId = filter.categoryId;
    }
    if (filter.brandId !== undefined) {
      where.brandId = filter.brandId;
    }
    const rows = await this.repo.find({
      where,
      relations: { category: true, brand: true },
      order: { name: 'ASC' },
    });
    const counts = await this.variantCounts(rows.map((r) => r.id));
    return rows.map((row) => ({
      ...row,
      variantCount: counts.get(row.id) ?? 0,
    }));
  }

  private async variantCounts(ids: number[]): Promise<Map<number, number>> {
    if (!ids.length) {
      return new Map();
    }
    const rows = await this.variants
      .createQueryBuilder('v')
      .select('v.product_id', 'productId')
      .addSelect('COUNT(*)::int', 'count')
      .where('v.product_id IN (:...ids)', { ids })
      .groupBy('v.product_id')
      .getRawMany<{ productId: number; count: number }>();
    return new Map(rows.map((r) => [r.productId, r.count]));
  }

  async findOne(id: number): Promise<Product> {
    const row = await this.repo.findOneBy({ id });
    if (!row) {
      throw new NotFoundException('Product not found');
    }
    return row;
  }


  async assertCreatable(dto: DeepPartial<Product>): Promise<void> {
    await this.assertNameFree(dto.name as string);
    await this.assertCodeFree(dto.code);
    await this.requireCategory(dto.categoryId);
    await this.requireBrand(dto.brandId);
  }

  buildRow(dto: DeepPartial<Product>): Product {
    return this.repo.create(this.defaultUz(dto, dto.name as string));
  }

  async create(dto: DeepPartial<Product>): Promise<Product> {
    await this.assertCreatable(dto);
    try {
      return await this.repo.save(this.buildRow(dto));
    } catch (error) {
      rethrowAsConflict(error, 'Product name or code already in use');
    }
  }

  async update(id: number, dto: DeepPartial<Product>): Promise<Product> {
    const current = await this.findOne(id);
    if (Object.keys(dto).length === 0) {
      return current;
    }
    if (dto.name !== undefined) {
      await this.assertNameFree(dto.name, id);
    }
    if (dto.code !== undefined) {
      await this.assertCodeFree(dto.code, id);
    }
    if (dto.categoryId !== undefined) {
      await this.requireCategory(dto.categoryId);
    }
    if (dto.brandId !== undefined) {
      await this.requireBrand(dto.brandId);
    }
    const patch =
      dto.translations === undefined
        ? dto
        : this.defaultUz(dto, dto.name ?? current.name);
    try {
      await this.repo.update(id, patch);
    } catch (error) {
      rethrowAsConflict(error, 'Product name or code already in use');
    }
    return this.findOne(id);
  }

  /** `translations.uz` defaults to `name`; the two may diverge later (D16). */
  private defaultUz(
    dto: DeepPartial<Product>,
    name: string,
  ): DeepPartial<Product> {
    const given = dto.translations as Translations | undefined;
    if (given?.[DEFAULT_LOCALE]) {
      return dto;
    }
    return { ...dto, translations: { ...given, [DEFAULT_LOCALE]: name } };
  }

  private async assertNameFree(name: string, exceptId?: number): Promise<void> {
    const where: FindOptionsWhere<Product> = { name };
    if (exceptId !== undefined) {
      where.id = Not(exceptId);
    }
    if (await this.repo.existsBy(where)) {
      throw new ConflictException('Product name already in use');
    }
  }

  private async assertCodeFree(
    code: string | null | undefined,
    exceptId?: number,
  ): Promise<void> {
    if (code == null) {
      return;
    }
    const where: FindOptionsWhere<Product> = { code };
    if (exceptId !== undefined) {
      where.id = Not(exceptId);
    }
    if (await this.repo.existsBy(where)) {
      throw new ConflictException('Product code already in use');
    }
  }

  private async requireCategory(
    categoryId: number | null | undefined,
  ): Promise<void> {
    if (categoryId == null) {
      return;
    }
    if (!(await this.categories.existsBy({ id: categoryId }))) {
      throw new NotFoundException(`Category ${categoryId} not found`);
    }
  }

  /** Clearing the brand (`null`) is legitimate — see the entity comment. */
  private async requireBrand(
    brandId: number | null | undefined,
  ): Promise<void> {
    if (brandId == null) {
      return;
    }
    if (!(await this.brands.existsBy({ id: brandId }))) {
      throw new NotFoundException(`Brand ${brandId} not found`);
    }
  }
}
