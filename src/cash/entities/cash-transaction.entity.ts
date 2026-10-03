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
import { User } from '../../users/entities/user.entity';
import { Currency } from '../../shared/enums/currency.enum';
import { CashDirection } from '../cash-direction.enum';
import { CashRefType } from '../cash-ref-type.enum';
import { CashAccount } from './cash-account.entity';
import { CashCategory } from './cash-category.entity';

@Index('IDX_cash_account_date', ['accountId', 'date', 'id'])
@Entity('cash_transactions')
export class CashTransaction {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 30, unique: true })
  number!: string;

  @Column({ name: 'account_id', type: 'int' })
  accountId!: number;

  @ManyToOne(() => CashAccount, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'account_id' })
  account!: CashAccount;

  @Column({ type: 'date' })
  date!: string;

  @Column({ type: 'varchar', length: 3 })
  direction!: CashDirection;

  @Column({ type: 'numeric', precision: 14, scale: 2 })
  amount!: string;

  @Column({ type: 'varchar', length: 3 })
  currency!: Currency;

  @Column({ type: 'numeric', precision: 14, scale: 2, nullable: true })
  rate!: string | null;

  @Column({ name: 'category_id', type: 'int', nullable: true })
  categoryId!: number | null;

  @ManyToOne(() => CashCategory, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category!: CashCategory | null;

  @Column({ name: 'ref_type', type: 'varchar', length: 20, nullable: true })
  refType!: CashRefType | null;

  @Column({ name: 'ref_id', type: 'int', nullable: true })
  refId!: number | null;

  @Index('IDX_cash_transfer', ['transferId'])
  @Column({ name: 'transfer_id', type: 'uuid', nullable: true })
  transferId!: string | null;

  @Index('UQ_cash_reverses', ['reversesTransactionId'], {
    unique: true,
    where: '"reverses_transaction_id" IS NOT NULL',
  })
  @Column({ name: 'reverses_transaction_id', type: 'int', nullable: true })
  reversesTransactionId!: number | null;

  @ManyToOne(() => CashTransaction, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reverses_transaction_id' })
  reverses!: CashTransaction | null;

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

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
