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
import { WarehouseProductDocument } from '../../warehouse/entities/warehouse-product-document.entity';
import { OrderReturnItem } from './order-return-item.entity';
import { Order } from './order.entity';

@Index('IDX_order_returns_order', ['orderId'])
@Entity('order_returns')
export class OrderReturn {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 30, unique: true })
  number!: string;

  @Column({ name: 'order_id', type: 'int' })
  orderId!: number;

  @ManyToOne(() => Order, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'order_id' })
  order!: Order;

  @Column({ type: 'date' })
  date!: string;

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

  @OneToMany(() => OrderReturnItem, (item) => item.orderReturn)
  items!: OrderReturnItem[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
