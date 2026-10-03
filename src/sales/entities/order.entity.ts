import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Currency } from '../../shared/enums/currency.enum';
import { WarehouseProductDocument } from '../../warehouse/entities/warehouse-product-document.entity';
import { OrderChannel, OrderStatus, OrderType } from '../order.enums';
import { Customer } from './customer.entity';
import { OrderItem } from './order-item.entity';

@Index('IDX_order_date', ['date', 'id'])
@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 30, unique: true })
  number!: string;

  @Column({ type: 'varchar', length: 12 })
  type!: OrderType;

  @Column({ type: 'varchar', length: 10 })
  channel!: OrderChannel;

  @Column({ type: 'varchar', length: 12 })
  status!: OrderStatus;

  @Column({ type: 'date' })
  date!: string;

  @Column({ name: 'customer_id', type: 'int', nullable: true })
  customerId!: number | null;

  @ManyToOne(() => Customer, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'customer_id' })
  customer!: Customer | null;

  @Column({ type: 'varchar', length: 3 })
  currency!: Currency;

  @Column({ type: 'numeric', precision: 14, scale: 2, nullable: true })
  rate!: string | null;

  @Column({ name: 'document_id', type: 'int', nullable: true })
  documentId!: number | null;

  @ManyToOne(() => WarehouseProductDocument, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'document_id' })
  document!: WarehouseProductDocument | null;

  @Column({
    name: 'client_ref',
    type: 'varchar',
    length: 64,
    unique: true,
    nullable: true,
  })
  clientRef!: string | null;

  @Column({ type: 'text', nullable: true })
  note!: string | null;

  @Column({ name: 'created_by', type: 'int' })
  createdBy!: number;

  @ManyToOne(() => User, { onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'created_by' })
  author!: User;

  @OneToMany(() => OrderItem, (item) => item.order)
  items!: OrderItem[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
