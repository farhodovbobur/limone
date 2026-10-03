import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { OrderItem } from './order-item.entity';
import { OrderReturn } from './order-return.entity';

@Index('IDX_order_return_items_return', ['orderReturnId'])
@Index('IDX_order_return_items_item', ['orderItemId'])
@Entity('order_return_items')
export class OrderReturnItem {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'order_return_id', type: 'int' })
  orderReturnId!: number;

  @ManyToOne(() => OrderReturn, (orderReturn) => orderReturn.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_return_id' })
  orderReturn!: OrderReturn;

  @Column({ name: 'order_item_id', type: 'int' })
  orderItemId!: number;

  @ManyToOne(() => OrderItem, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'order_item_id' })
  orderItem!: OrderItem;

  @Column({ type: 'int' })
  qty!: number;

  @Column({ type: 'numeric', precision: 14, scale: 2 })
  total!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
