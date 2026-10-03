import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CashDirection } from '../cash/cash-direction.enum';
import { CashLedgerService } from '../cash/cash-ledger.service';
import { CashRefType } from '../cash/cash-ref-type.enum';
import { CashAccount } from '../cash/entities/cash-account.entity';
import { nextDocumentNumber } from '../shared/document-number';
import { round2 } from '../shared/money';
import { DocumentType } from '../warehouse/document-type.enum';
import { WarehouseLedgerService } from '../warehouse/warehouse-ledger.service';
import { OrderStatus } from './order.enums';
import { OrderItem } from './entities/order-item.entity';
import { OrderReturnItem } from './entities/order-return-item.entity';
import { OrderReturn } from './entities/order-return.entity';
import { Order } from './entities/order.entity';

export interface ReturnLineInput {
  orderItemId: number;
  qty: number;
}

export interface RefundInput {
  accountId: number;
  amount: number;
}

export interface CreateReturnInput {
  date: string;
  categoryId: number;
  lines: ReturnLineInput[];
  refunds: RefundInput[];
  clientRef?: string | null;
  note?: string | null;
}

export type ReturnView = OrderReturn & { total: string };

export interface PlacedReturn {
  orderReturn: ReturnView;
  replayed: boolean;
}

interface Returned {
  qty: number;
  total: number;
}

@Injectable()
export class OrderReturnsService {
  constructor(
    @InjectRepository(OrderReturn)
    private readonly returns: Repository<OrderReturn>,
    private readonly warehouse: WarehouseLedgerService,
    private readonly cash: CashLedgerService,
    private readonly dataSource: DataSource,
  ) {}

  async create(
    orderId: number,
    input: CreateReturnInput,
    createdBy: number,
  ): Promise<PlacedReturn> {
    return this.dataSource.transaction(async (tx) => {
      if (input.clientRef) {
        const existing = await tx.findOne(OrderReturn, {
          where: { clientRef: input.clientRef },
          select: { id: true, orderId: true },
        });
        if (existing) {
          if (existing.orderId !== orderId) {
            throw new ConflictException(
              `Reference ${input.clientRef} already belongs to a return of another order`,
            );
          }
          return {
            orderReturn: await this.load(tx, existing.id),
            replayed: true,
          };
        }
      }

      const order = await tx.findOne(Order, {
        where: { id: orderId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) {
        throw new NotFoundException('Order not found');
      }
      if (order.status !== OrderStatus.FULFILLED) {
        throw new ConflictException(
          `${order.number} was never handed over, so there is nothing to take back`,
        );
      }
      if (input.date < order.date) {
        throw new BadRequestException(
          `A return cannot be dated before the sale it takes back (${order.date})`,
        );
      }

      const wanted = new Map<number, number>();
      for (const line of input.lines) {
        wanted.set(
          line.orderItemId,
          (wanted.get(line.orderItemId) ?? 0) + line.qty,
        );
      }

      const sold = new Map(
        (await tx.find(OrderItem, { where: { orderId } })).map((item) => [
          item.id,
          item,
        ]),
      );
      const foreign = [...wanted.keys()].filter((id) => !sold.has(id));
      if (foreign.length > 0) {
        throw new BadRequestException(
          `These lines are not on ${order.number}: ${foreign.join(', ')}`,
        );
      }

      const prior = await this.returnedSoFar(tx, [...wanted.keys()]);
      const lines = [...wanted].map(([orderItemId, qty]) => {
        const item = sold.get(orderItemId)!;
        const before = prior.get(orderItemId) ?? { qty: 0, total: 0 };
        if (before.qty + qty > item.qty) {
          throw new ConflictException(
            `Line ${orderItemId}: ${item.qty} sold, ${before.qty} already returned — ${qty} more cannot come back`,
          );
        }
        const closesLine = before.qty + qty === item.qty;
        const total = closesLine
          ? round2(Number(item.total) - before.total)
          : round2((Number(item.total) * qty) / item.qty);
        return { orderItemId, variantId: item.variantId, qty, total };
      });

      const owed = round2(lines.reduce((sum, line) => sum + line.total, 0));
      await this.requireRefundAccounts(tx, input.refunds, order);
      const refunded = round2(
        input.refunds.reduce((sum, refund) => sum + refund.amount, 0),
      );
      if (refunded !== owed) {
        throw new BadRequestException(
          `A return gives back what was paid — the lines come to ${owed}, the refunds to ${refunded}`,
        );
      }

      const orderReturn = await tx.save(
        tx.create(OrderReturn, {
          number: await nextDocumentNumber(tx, 'RETURN', input.date),
          orderId,
          date: input.date,
          clientRef: input.clientRef ?? null,
          note: input.note ?? null,
          createdBy,
        }),
      );

      await tx.save(
        OrderReturnItem,
        lines.map((line) =>
          tx.create(OrderReturnItem, {
            orderReturnId: orderReturn.id,
            orderItemId: line.orderItemId,
            qty: line.qty,
            total: line.total.toFixed(2),
          }),
        ),
      );

      const posted = await this.warehouse.post(
        {
          type: DocumentType.RETURN,
          date: input.date,
          note: order.number,
          lines: lines.map((line) => ({
            variantId: line.variantId,
            qty: line.qty,
          })),
        },
        createdBy,
        tx,
      );

      for (const refund of input.refunds) {
        await this.cash.post(
          {
            accountId: refund.accountId,
            date: input.date,
            direction: CashDirection.OUT,
            amount: refund.amount,
            categoryId: input.categoryId,
            refType: CashRefType.ORDER_RETURN,
            refId: orderReturn.id,
          },
          createdBy,
          tx,
        );
      }

      orderReturn.documentId = posted.document.id;
      await tx.save(orderReturn);

      return {
        orderReturn: await this.load(tx, orderReturn.id),
        replayed: false,
      };
    });
  }

  async list(orderId: number): Promise<ReturnView[]> {
    const em = this.returns.manager;
    if (!(await em.existsBy(Order, { id: orderId }))) {
      throw new NotFoundException('Order not found');
    }
    const rows = await this.returns.find({
      where: { orderId },
      relations: { items: { orderItem: true } },
      order: { date: 'ASC', id: 'ASC' },
    });
    const totals = await this.totalsOf(
      em,
      rows.map((row) => row.id),
    );
    return rows.map((row) => ({
      ...row,
      total: totals.get(row.id) ?? '0.00',
    }));
  }

  private async load(em: EntityManager, id: number): Promise<ReturnView> {
    const found = await em.findOne(OrderReturn, {
      where: { id },
      relations: { items: { orderItem: true } },
    });
    if (!found) {
      throw new NotFoundException('Return not found');
    }
    const totals = await this.totalsOf(em, [found.id]);
    return { ...found, total: totals.get(found.id) ?? '0.00' };
  }

  private async returnedSoFar(
    em: EntityManager,
    orderItemIds: number[],
  ): Promise<Map<number, Returned>> {
    const rows: { order_item_id: number; qty: string; total: string }[] =
      await em.query(
        `SELECT order_item_id, SUM(qty) AS qty, SUM(total) AS total
           FROM order_return_items
          WHERE order_item_id = ANY($1)
          GROUP BY order_item_id`,
        [orderItemIds],
      );
    return new Map(
      rows.map((row) => [
        row.order_item_id,
        { qty: Number(row.qty), total: Number(row.total) },
      ]),
    );
  }

  private async totalsOf(
    em: EntityManager,
    returnIds: number[],
  ): Promise<Map<number, string>> {
    if (returnIds.length === 0) {
      return new Map();
    }
    const rows: { order_return_id: number; total: string }[] = await em.query(
      `SELECT order_return_id, SUM(total) AS total
         FROM order_return_items
        WHERE order_return_id = ANY($1)
        GROUP BY order_return_id`,
      [returnIds],
    );
    return new Map(rows.map((row) => [row.order_return_id, row.total]));
  }

  private async requireRefundAccounts(
    em: EntityManager,
    refunds: RefundInput[],
    order: Order,
  ): Promise<void> {
    const ids = [...new Set(refunds.map((refund) => refund.accountId))];
    const accounts = await em.find(CashAccount, { where: { id: In(ids) } });
    if (accounts.length !== ids.length) {
      throw new NotFoundException(
        'A refund names an account that does not exist',
      );
    }
    const foreign = accounts.find(
      (account) => account.currency !== order.currency,
    );
    if (foreign) {
      throw new BadRequestException(
        `${order.number} was paid in ${order.currency} — ${foreign.name} holds ${foreign.currency}`,
      );
    }
  }
}
