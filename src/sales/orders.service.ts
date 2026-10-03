import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { CashDirection } from '../cash/cash-direction.enum';
import { CashLedgerService } from '../cash/cash-ledger.service';
import { CashRefType } from '../cash/cash-ref-type.enum';
import { CashAccount } from '../cash/entities/cash-account.entity';
import { ExchangeRatesService } from '../exchange-rates/exchange-rates.service';
import { ProductPrice } from '../pricing/entities/product-price.entity';
import { ProductPricesService } from '../pricing/product-prices.service';
import { nextDocumentNumber } from '../shared/document-number';
import { Currency } from '../shared/enums/currency.enum';
import { round2, toUsd, toUzs } from '../shared/money';
import { DocumentType } from '../warehouse/document-type.enum';
import { WarehouseLedgerService } from '../warehouse/warehouse-ledger.service';
import { OrderChannel, OrderStatus, OrderType } from './order.enums';
import { OrderItem } from './entities/order-item.entity';
import { Order } from './entities/order.entity';

export interface OrderLineInput {
  variantId: number;
  qty: number;
  discount?: number;
}

export interface OrderPaymentInput {
  accountId: number;
  amount: number;
}

export interface CreateOrderInput {
  date: string;
  channel?: OrderChannel;
  customerId?: number | null;
  categoryId: number;
  lines: OrderLineInput[];
  payments: OrderPaymentInput[];
  clientRef?: string | null;
  note?: string | null;
}

export interface OrderFilter {
  customerId?: number;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export type OrderSummary = Order & { total: string };

export type OrderLineView = OrderItem & { returned: number };

export type OrderView = Omit<Order, 'items'> & {
  items: OrderLineView[];
  total: string;
};

export interface PlacedOrder {
  order: OrderView;
  replayed: boolean;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orders: Repository<Order>,
    private readonly prices: ProductPricesService,
    private readonly rates: ExchangeRatesService,
    private readonly warehouse: WarehouseLedgerService,
    private readonly cash: CashLedgerService,
    private readonly dataSource: DataSource,
  ) {}

  async create(
    input: CreateOrderInput,
    createdBy: number,
  ): Promise<PlacedOrder> {
    return this.dataSource.transaction(async (tx) => {
      if (input.clientRef) {
        const existing = await tx.findOne(Order, {
          where: { clientRef: input.clientRef },
          select: { id: true },
        });
        if (existing) {
          return { order: await this.load(tx, existing.id), replayed: true };
        }
      }

      const currency = await this.tenderCurrency(tx, input.payments);
      const variantIds = [...new Set(input.lines.map((l) => l.variantId))];
      await this.requireSellable(tx, variantIds);

      const prices = await this.prices.effectiveFor(variantIds, input.date);
      const rate = await this.rates.findEffectiveOrNull(input.date);
      let converted = false;

      const items = input.lines.map((line) => {
        const listed = prices.get(line.variantId);
        if (!listed) {
          throw new ConflictException(
            `Variant ${line.variantId} has no price on ${input.date} — price it before selling it`,
          );
        }
        if (listed.currency !== currency) {
          converted = true;
        }
        const price = this.inCurrency(listed, currency, rate, input.date);
        const discount = line.discount ?? 0;
        const lineTotal = round2(price * line.qty - discount);
        if (lineTotal < 0) {
          throw new BadRequestException(
            `A discount cannot be larger than the line it discounts`,
          );
        }
        return {
          variantId: line.variantId,
          qty: line.qty,
          price: price.toFixed(2),
          discount: discount.toFixed(2),
          total: lineTotal.toFixed(2),
        };
      });

      const total = round2(
        items.reduce((sum, item) => sum + Number(item.total), 0),
      );
      const paid = round2(
        input.payments.reduce((sum, payment) => sum + payment.amount, 0),
      );
      if (paid !== total) {
        throw new BadRequestException(
          `A sale is paid in full — the lines come to ${total}, the payments to ${paid}`,
        );
      }

      const order = await tx.save(
        tx.create(Order, {
          number: await nextDocumentNumber(tx, 'SALE', input.date),
          type: OrderType.READY_MADE,
          channel: input.channel ?? OrderChannel.SHOP,
          status: OrderStatus.FULFILLED,
          date: input.date,
          customerId: input.customerId ?? null,
          currency,
          rate:
            converted || currency !== Currency.UZS
              ? (rate?.rate ?? null)
              : null,
          clientRef: input.clientRef ?? null,
          note: input.note ?? null,
          createdBy,
        }),
      );

      await tx.save(
        OrderItem,
        items.map((item) =>
          tx.create(OrderItem, { ...item, orderId: order.id }),
        ),
      );

      const posted = await this.warehouse.post(
        {
          type: DocumentType.SALE,
          date: input.date,
          note: order.number,
          lines: input.lines.map((line) => ({
            variantId: line.variantId,
            qty: -line.qty,
          })),
        },
        createdBy,
        tx,
      );

      for (const payment of input.payments) {
        await this.cash.post(
          {
            accountId: payment.accountId,
            date: input.date,
            direction: CashDirection.IN,
            amount: payment.amount,
            categoryId: input.categoryId,
            refType: CashRefType.ORDER,
            refId: order.id,
          },
          createdBy,
          tx,
        );
      }

      order.documentId = posted.document.id;
      await tx.save(order);

      return { order: await this.load(tx, order.id), replayed: false };
    });
  }

  async list(
    filter: OrderFilter,
  ): Promise<{ rows: OrderSummary[]; total: number }> {
    const qb = this.orders
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.customer', 'customer')
      .orderBy('o.date', 'DESC')
      .addOrderBy('o.id', 'DESC');

    if (filter.customerId !== undefined) {
      qb.andWhere('o.customer_id = :customerId', {
        customerId: filter.customerId,
      });
    }
    if (filter.from !== undefined) {
      qb.andWhere('o.date >= :from', { from: filter.from });
    }
    if (filter.to !== undefined) {
      qb.andWhere('o.date <= :to', { to: filter.to });
    }

    const [rows, total] = await qb
      .take(Math.min(Math.max(filter.limit ?? 50, 1), 200))
      .skip(Math.max(filter.offset ?? 0, 0))
      .getManyAndCount();

    const totals = await this.totalsOf(
      this.orders.manager,
      rows.map((row) => row.id),
    );
    return {
      rows: rows.map((row) => ({
        ...row,
        total: totals.get(row.id) ?? '0.00',
      })),
      total,
    };
  }

  findOne(id: number): Promise<OrderView> {
    return this.load(this.orders.manager, id);
  }

  private async totalsOf(
    em: EntityManager,
    orderIds: number[],
  ): Promise<Map<number, string>> {
    if (orderIds.length === 0) {
      return new Map();
    }
    const rows: { order_id: number; total: string }[] = await em.query(
      `SELECT order_id, SUM(total) AS total
         FROM order_items
        WHERE order_id = ANY($1)
        GROUP BY order_id`,
      [orderIds],
    );
    return new Map(rows.map((row) => [row.order_id, row.total]));
  }

  private async load(em: EntityManager, id: number): Promise<OrderView> {
    const order = await em.findOne(Order, {
      where: { id },
      relations: {
        customer: true,
        items: { variant: { product: true, size: true, color: true } },
      },
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    const totals = await this.totalsOf(em, [order.id]);
    const returned: { order_item_id: number; qty: string }[] = await em.query(
      `SELECT r.order_item_id, SUM(r.qty) AS qty
         FROM order_return_items r
         JOIN order_items i ON i.id = r.order_item_id
        WHERE i.order_id = $1
        GROUP BY r.order_item_id`,
      [order.id],
    );
    const back = new Map(
      returned.map((row) => [row.order_item_id, Number(row.qty)]),
    );
    return {
      ...order,
      items: order.items.map((item) => ({
        ...item,
        returned: back.get(item.id) ?? 0,
      })),
      total: totals.get(order.id) ?? '0.00',
    };
  }

  private async tenderCurrency(
    em: EntityManager,
    payments: OrderPaymentInput[],
  ): Promise<Currency> {
    const ids = [...new Set(payments.map((p) => p.accountId))];
    const accounts = await em.find(CashAccount, { where: { id: In(ids) } });
    if (accounts.length !== ids.length) {
      throw new NotFoundException(
        'A payment names an account that is not open',
      );
    }
    const closed = accounts.find((account) => !account.isActive);
    if (closed) {
      throw new ConflictException(`${closed.name} is closed`);
    }
    const currencies = new Set(accounts.map((account) => account.currency));
    if (currencies.size > 1) {
      throw new BadRequestException(
        'One sale is taken in one currency — split tenders share the currency they are paid in',
      );
    }
    return accounts[0].currency;
  }

  private async requireSellable(
    em: EntityManager,
    variantIds: number[],
  ): Promise<void> {
    const found = await em.find(ProductVariant, {
      where: { id: In(variantIds), isActive: true },
      select: { id: true },
    });
    if (found.length !== variantIds.length) {
      const known = new Set(found.map((variant) => variant.id));
      const missing = variantIds.filter((id) => !known.has(id));
      throw new BadRequestException(
        `These variants cannot be sold: ${missing.join(', ')}`,
      );
    }
  }

  private inCurrency(
    listed: ProductPrice,
    currency: Currency,
    rate: { rate: string } | null,
    date: string,
  ): number {
    if (listed.currency === currency) {
      return round2(Number(listed.price));
    }
    if (!rate) {
      throw new ConflictException(
        `No exchange rate on ${date} — enter one before selling a ${listed.currency} price for ${currency}`,
      );
    }
    const money = {
      currency: listed.currency,
      amount: Number(listed.price),
      rate: Number(rate.rate),
    };
    return currency === Currency.UZS ? toUzs(money) : toUsd(money);
  }
}
