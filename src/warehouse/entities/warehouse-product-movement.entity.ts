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
import { ProductVariant } from '../../catalog/entities/product-variant.entity';
import { WarehouseProductDocument } from './warehouse-product-document.entity';

@Index('IDX_movement_variant', ['variantId', 'id'])
@Index('IDX_movement_document', ['documentId'])
@Entity('warehouse_product_movements')
export class WarehouseProductMovement {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'document_id', type: 'int' })
  documentId!: number;

  @ManyToOne(() => WarehouseProductDocument, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'document_id' })
  document!: WarehouseProductDocument;

  @Column({ name: 'variant_id', type: 'int' })
  variantId!: number;

  @ManyToOne(() => ProductVariant, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'variant_id' })
  variant!: ProductVariant;

  @Column({ type: 'int' })
  qty!: number;

  @Index('UQ_movement_corrects', ['correctsMovementId'], {
    unique: true,
    where: '"corrects_movement_id" IS NOT NULL',
  })
  @Column({ name: 'corrects_movement_id', type: 'int', nullable: true })
  correctsMovementId!: number | null;

  @ManyToOne(() => WarehouseProductMovement, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'corrects_movement_id',
    foreignKeyConstraintName: 'FK_movement_corrects_movement',
  })
  corrects!: WarehouseProductMovement | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
