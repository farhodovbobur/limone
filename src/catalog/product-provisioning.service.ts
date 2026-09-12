import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { DataSource, type DeepPartial } from 'typeorm';
import { ProductPrice } from '../pricing/entities/product-price.entity';
import { PRICE_EDITORS } from '../pricing/pricing.roles';
import { ProductPricesService } from '../pricing/product-prices.service';
import { rethrowAsConflict } from '../shared/db-errors';
import { Currency } from '../shared/enums/currency.enum';
import { Product } from './entities/product.entity';
import { ProductVariant } from './entities/product-variant.entity';
import {
  ProductVariantsService,
  variantIdentity,
} from './product-variants.service';
import { ProductsService } from './products.service';

export interface ProvisionInput {
  product: DeepPartial<Product>;
  groups: { colorId: number; color2Id?: number | null; sizeIds: number[] }[];
  prices?: {
    currency: Currency;
    date: string;
    rows: {
      sizeId: number;
      colorId: number;
      color2Id?: number | null;
      cost: number;
      price: number;
    }[];
  };
}

export interface ProvisionResult {
  product: Product;
  variants: ProductVariant[];
  priced: number;
}

@Injectable()
export class ProductProvisioningService {
  constructor(
    private readonly products: ProductsService,
    private readonly variants: ProductVariantsService,
    private readonly prices: ProductPricesService,
    private readonly dataSource: DataSource,
  ) {}

  async provision(
    input: ProvisionInput,
    actor: { sub: number; role: string },
  ): Promise<ProvisionResult> {
    this.assertMayPrice(input, actor.role);
    await this.products.assertCreatable(input.product);

    const plan = await this.variants.plan(
      {
        name: input.product.name as string,
        code: input.product.code ?? null,
      },
      input.groups.map((g) => ({
        sizeIds: g.sizeIds,
        colors: [{ colorId: g.colorId, color2Id: g.color2Id }],
      })),
    );
    if (!plan.rows.length) {
      throw new BadRequestException('These groups build no variants');
    }

    const wanted = this.pricesByVariant(input, plan.rows);
    const rate = input.prices
      ? await this.prices.rateOn(input.prices.date)
      : null;

    return this.dataSource.transaction(async (manager) => {
      let product: Product;
      try {
        product = await manager.save(
          Product,
          this.products.buildRow(input.product),
        );
      } catch (error) {
        rethrowAsConflict(error, 'Product name or code already in use');
      }

      for (const row of plan.rows) {
        row.productId = product.id;
      }
      const { variants } = await this.variants.commit(plan, actor.sub, manager);

      let priced = 0;
      if (input.prices && wanted.size) {
        const rows = variants
          .map((v) => {
            const money = wanted.get(
              variantIdentity(v.sizeId, v.colorId, v.color2Id),
            );
            return money
              ? this.prices.buildRow(
                  {
                    variantId: v.id,
                    currency: input.prices!.currency,
                    date: input.prices!.date,
                    cost: money.cost,
                    price: money.price,
                  },
                  rate,
                  actor.sub,
                )
              : null;
          })
          .filter((r) => r !== null);
        await manager.save(ProductPrice, rows);
        priced = rows.length;
      }

      return { product, variants, priced };
    });
  }

  private assertMayPrice(input: ProvisionInput, role: string): void {
    if (!input.prices) {
      return;
    }
    if (!(PRICE_EDITORS as readonly string[]).includes(role)) {
      throw new ForbiddenException(
        'Setting prices is not allowed for this role',
      );
    }
  }

  private pricesByVariant(
    input: ProvisionInput,
    rows: ProductVariant[],
  ): Map<string, { cost: number; price: number }> {
    const wanted = new Map<string, { cost: number; price: number }>();
    if (!input.prices) {
      return wanted;
    }
    const planned = new Set(
      rows.map((r) => variantIdentity(r.sizeId, r.colorId, r.color2Id)),
    );
    for (const row of input.prices.rows) {
      const key = variantIdentity(row.sizeId, row.colorId, row.color2Id);
      if (!planned.has(key)) {
        throw new BadRequestException(
          'A price names a variant these groups do not build',
        );
      }
      if (wanted.has(key)) {
        throw new BadRequestException(
          'Two prices for the same variant on the same day',
        );
      }
      wanted.set(key, { cost: row.cost, price: row.price });
    }
    return wanted;
  }
}
