import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { ExchangeRatesService } from '../exchange-rates/exchange-rates.service';
import { Currency } from '../shared/enums/currency.enum';
import { round2 } from '../shared/money';
import { ProductPrice } from './entities/product-price.entity';
import { computeMarkup } from './markup';

export interface CreatePriceInput {
  variantId: number;
  currency: Currency;
  price: number;
  date: string;
  cost: number;
  note?: string | null;
}

export interface PriceListRow {
  variant: ProductVariant;
  price: ProductPrice | null;
}

@Injectable()
export class ProductPricesService {
  constructor(
    @InjectRepository(ProductPrice)
    private readonly repo: Repository<ProductPrice>,
    @InjectRepository(ProductVariant)
    private readonly variants: Repository<ProductVariant>,
    private readonly rates: ExchangeRatesService,
  ) {}

  async list(asOf: string, productId?: number): Promise<PriceListRow[]> {
    const where = productId === undefined ? {} : { productId };
    const [variants, prices] = await Promise.all([
      this.variants.find({
        where: { isActive: true, product: { isActive: true }, ...where },
        relations: { product: true, size: true, color: true, color2: true },
        order: { product: { name: 'ASC' }, size: { sortOrder: 'ASC' } },
      }),
      this.currentPrices(asOf, productId),
    ]);

    const byVariant = new Map(prices.map((p) => [p.variantId, p]));
    return variants.map((variant) => ({
      variant,
      price: byVariant.get(variant.id) ?? null,
    }));
  }

  async history(variantId: number): Promise<ProductPrice[]> {
    await this.requireVariant(variantId);
    return this.repo.find({
      where: { variantId },
      order: { date: 'DESC', id: 'DESC' },
    });
  }

  buildRow(
    input: CreatePriceInput,
    rate: string | null,
    createdBy: number,
  ): ProductPrice {
    const price = round2(input.price);
    const cost = round2(input.cost);
    const markup = computeMarkup(price, cost);

    return this.repo.create({
      variantId: input.variantId,
      date: input.date,
      currency: input.currency,
      price: price.toFixed(2),
      rate,
      cost: cost.toFixed(2),
      markupFixed: markup.fixed === null ? null : markup.fixed.toFixed(2),
      markupPercent: markup.percent === null ? null : markup.percent.toFixed(2),
      note: input.note ?? null,
      createdBy,
    });
  }

  async create(
    dto: CreatePriceInput,
    createdBy: number,
  ): Promise<ProductPrice> {
    await this.requireVariant(dto.variantId);
    const rate = await this.rateOn(dto.date);
    return this.repo.save(this.buildRow(dto, rate, createdBy));
  }

  async effectiveFor(
    variantIds: number[],
    asOf: string,
  ): Promise<Map<number, ProductPrice>> {
    if (variantIds.length === 0) {
      return new Map();
    }
    const rows = await this.repo
      .createQueryBuilder('p')
      .distinctOn(['p.variantId'])
      .where('p.date <= :asOf', { asOf })
      .andWhere('p.variant_id IN (:...ids)', { ids: variantIds })
      .orderBy('p.variantId', 'ASC')
      .addOrderBy('p.date', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .getMany();
    return new Map(rows.map((row) => [row.variantId, row]));
  }

  async rateOn(date: string): Promise<string | null> {
    return (await this.rates.findEffectiveOrNull(date))?.rate ?? null;
  }

  private currentPrices(
    asOf: string,
    productId?: number,
  ): Promise<ProductPrice[]> {
    const qb = this.repo
      .createQueryBuilder('p')
      .distinctOn(['p.variantId'])
      .where('p.date <= :asOf', { asOf })
      .orderBy('p.variantId', 'ASC')
      .addOrderBy('p.date', 'DESC')
      .addOrderBy('p.id', 'DESC');

    if (productId !== undefined) {
      qb.innerJoin('p.variant', 'v').andWhere('v.product_id = :productId', {
        productId,
      });
    }
    return qb.getMany();
  }

  private async requireVariant(id: number): Promise<void> {
    if (!(await this.variants.existsBy({ id }))) {
      throw new NotFoundException(`Variant ${id} not found`);
    }
  }
}
