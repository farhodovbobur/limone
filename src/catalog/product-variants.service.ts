import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { internalCode } from './barcode';
import { Color } from './entities/color.entity';
import { BarcodeType, ProductBarcode } from './entities/product-barcode.entity';
import { Product } from './entities/product.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { Size } from './entities/size.entity';
import {
  isUniqueViolation,
  rethrowAsConflict,
  violatedTable,
} from '../shared/db-errors';
import { buildSku, uniqueSku } from './sku';

export interface VariantFilter {
  productId?: number;
  sizeId?: number;
  colorId?: number;
  includeInactive?: boolean;
}

export interface ColorPair {
  colorId: number;
  color2Id?: number | null;
}

export interface VariantPlan {
  rows: ProductVariant[];
  skipped: number;
}

export interface CreateVariantsResult {
  created: number;
  skipped: number;
  variants: ProductVariant[];
}

export const variantIdentity = (
  sizeId: number,
  colorId: number,
  color2Id?: number | null,
) => `${sizeId}:${colorId}:${color2Id ?? ''}`;

@Injectable()
export class ProductVariantsService {
  constructor(
    @InjectRepository(ProductVariant)
    private readonly repo: Repository<ProductVariant>,
    @InjectRepository(Product)
    private readonly products: Repository<Product>,
    @InjectRepository(Size)
    private readonly sizes: Repository<Size>,
    @InjectRepository(Color)
    private readonly colors: Repository<Color>,
    private readonly dataSource: DataSource,
  ) {}

  list(filter: VariantFilter = {}): Promise<ProductVariant[]> {
    const qb = this.repo
      .createQueryBuilder('v')
      .leftJoinAndSelect('v.product', 'product')
      .leftJoinAndSelect('v.size', 'size')
      .leftJoinAndSelect('v.color', 'color')
      .leftJoinAndSelect('v.color2', 'color2')
      .orderBy('product.name', 'ASC')
      .addOrderBy('size.sortOrder', 'ASC');

    if (!filter.includeInactive) {
      qb.andWhere('v.is_active = true');
    }
    if (filter.productId !== undefined) {
      qb.andWhere('v.product_id = :productId', { productId: filter.productId });
    }
    if (filter.sizeId !== undefined) {
      qb.andWhere('v.size_id = :sizeId', { sizeId: filter.sizeId });
    }
    if (filter.colorId !== undefined) {
      qb.andWhere('(v.color_id = :colorId OR v.color2_id = :colorId)', {
        colorId: filter.colorId,
      });
    }

    return qb.getMany();
  }

  async findOne(id: number): Promise<ProductVariant> {
    const row = await this.repo.findOne({
      where: { id },
      relations: { product: true, size: true, color: true, color2: true },
    });
    if (!row) {
      throw new NotFoundException('Variant not found');
    }
    return row;
  }

  async plan(
    product: { id?: number; name: string; code: string | null },
    blocks: { sizeIds: number[]; colors: ColorPair[] }[],
  ): Promise<VariantPlan> {
    for (const block of blocks) {
      for (const pair of block.colors) {
        this.assertDistinctColours(pair);
      }
    }
    const [sizes, colorRows] = await Promise.all([
      this.requireSizes(blocks.flatMap((b) => b.sizeIds)),
      this.requireColors(
        blocks.flatMap((b) =>
          b.colors.flatMap((c) =>
            [c.colorId, c.color2Id].filter((v): v is number => v != null),
          ),
        ),
      ),
    ]);

    const existing =
      product.id === undefined
        ? new Set<string>()
        : new Set(
            (
              await this.repo.find({
                where: { productId: product.id },
                select: { sizeId: true, colorId: true, color2Id: true },
              })
            ).map((v) => variantIdentity(v.sizeId, v.colorId, v.color2Id)),
          );
    const pendingKeys = new Set<string>();
    const wanted: { sizeId: number; pair: ColorPair; base: string }[] = [];
    let skipped = 0;

    for (const block of blocks) {
      for (const sizeId of block.sizeIds) {
        for (const pair of block.colors) {
          const key = variantIdentity(sizeId, pair.colorId, pair.color2Id);
          if (existing.has(key) || pendingKeys.has(key)) {
            skipped += 1;
            continue;
          }
          pendingKeys.add(key);
          wanted.push({
            sizeId,
            pair,
            base: buildSku({
              productCode: product.code,
              productName: product.name,
              sizeName: sizes.get(sizeId)!.name,
              colorName: colorRows.get(pair.colorId)!.name,
              color2Name:
                pair.color2Id != null
                  ? colorRows.get(pair.color2Id)!.name
                  : null,
            }),
          });
        }
      }
    }

    const taken = await this.takenSkus(wanted.map((w) => w.base));
    const rows = wanted.map((w) => {
      const sku = uniqueSku(w.base, (candidate) => taken.has(candidate));
      taken.add(sku);
      return this.repo.create({
        productId: product.id,
        sizeId: w.sizeId,
        colorId: w.pair.colorId,
        color2Id: w.pair.color2Id ?? null,
        sku,
      });
    });

    return { rows, skipped };
  }

  async commit(
    plan: VariantPlan,
    createdBy: number,
    manager?: EntityManager,
  ): Promise<CreateVariantsResult> {
    try {
      const saved = plan.rows.length
        ? await this.saveWithInternalCodes(plan.rows, createdBy, manager)
        : [];
      return {
        created: saved.length,
        skipped: plan.skipped,
        variants: await this.withRelations(saved, manager),
      };
    } catch (error) {
      this.rethrowConflict(
        error,
        'A concurrent writer created one of these variants — re-send the same payload, existing rows are skipped',
      );
    }
  }

  async create(
    dto: { productId: number; sizeIds: number[]; colors: ColorPair[] },
    createdBy: number,
  ): Promise<CreateVariantsResult> {
    const product = await this.requireProduct(dto.productId);
    const plan = await this.plan(product, [
      { sizeIds: dto.sizeIds, colors: dto.colors },
    ]);
    return this.commit(plan, createdBy);
  }

  async update(
    id: number,
    dto: { sku?: string; isActive?: boolean },
  ): Promise<ProductVariant> {
    const current = await this.findOne(id);
    if (Object.keys(dto).length === 0) {
      return current;
    }
    if (dto.sku !== undefined) {
      const clash = await this.repo.findOneBy({ sku: dto.sku });
      if (clash && clash.id !== id) {
        throw new ConflictException(`SKU ${dto.sku} is already in use`);
      }
    }
    try {
      await this.repo.update(id, dto);
    } catch (error) {
      rethrowAsConflict(error, `SKU ${dto.sku} is already in use`);
    }
    return this.findOne(id);
  }

  private async withRelations(
    saved: ProductVariant[],
    manager?: EntityManager,
  ): Promise<ProductVariant[]> {
    if (!saved.length) {
      return [];
    }
    const repo = manager ? manager.getRepository(ProductVariant) : this.repo;
    return repo.find({
      where: { id: In(saved.map((v) => v.id)) },
      relations: { size: true, color: true, color2: true },
      order: { id: 'ASC' },
    });
  }

  private saveWithInternalCodes(
    rows: ProductVariant[],
    createdBy: number,
    manager?: EntityManager,
  ): Promise<ProductVariant[]> {
    const write = async (em: EntityManager) => {
      const saved = await em.save(ProductVariant, rows);
      await em.save(
        ProductBarcode,
        saved.map((v) =>
          em.create(ProductBarcode, {
            variantId: v.id,
            code: internalCode(v.id),
            type: BarcodeType.INTERNAL,
            createdBy,
          }),
        ),
      );
      return saved;
    };
    return manager ? write(manager) : this.dataSource.transaction(write);
  }

  private async takenSkus(bases: string[]): Promise<Set<string>> {
    if (!bases.length) {
      return new Set();
    }
    const rows = await this.repo
      .createQueryBuilder('v')
      .select('v.sku', 'sku')
      .where('v.sku LIKE ANY(:patterns)', {
        patterns: [...new Set(bases)].map((base) => `${base}%`),
      })
      .getRawMany<{ sku: string }>();
    return new Set(rows.map((r) => r.sku));
  }

  private assertDistinctColours(pair: ColorPair): void {
    if (pair.color2Id != null && pair.color2Id === pair.colorId) {
      throw new BadRequestException(
        'A two-colour garment needs two different colours',
      );
    }
  }

  private rethrowConflict(error: unknown, fallback: string): never {
    if (
      isUniqueViolation(error) &&
      violatedTable(error) === 'product_barcodes'
    ) {
      throw new ConflictException(
        "A learned barcode already uses this variant's internal code — remove that barcode and retry",
      );
    }
    rethrowAsConflict(error, fallback);
  }

  private async requireProduct(id: number): Promise<Product> {
    const product = await this.products.findOneBy({ id });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  private async requireSizes(ids: number[]): Promise<Map<number, Size>> {
    return this.requireAll(this.sizes, ids, 'Size');
  }

  private async requireColors(ids: number[]): Promise<Map<number, Color>> {
    return this.requireAll(this.colors, ids, 'Colour');
  }

  private async requireAll<T extends { id: number }>(
    repo: Repository<T>,
    ids: number[],
    label: string,
  ): Promise<Map<number, T>> {
    const wanted = [...new Set(ids)];
    if (!wanted.length) {
      return new Map();
    }
    const rows = await repo.find({
      where: { id: In(wanted) } as never,
    });
    const found = new Map(rows.map((r) => [r.id, r]));
    const missing = wanted.find((id) => !found.has(id));
    if (missing !== undefined) {
      throw new NotFoundException(`${label} ${missing} not found`);
    }
    return found;
  }
}
