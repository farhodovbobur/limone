import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CashModule } from '../cash/cash.module';
import { ExchangeRatesModule } from '../exchange-rates/exchange-rates.module';
import { PricingModule } from '../pricing/pricing.module';
import { WarehouseModule } from '../warehouse/warehouse.module';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';
import { Customer } from './entities/customer.entity';
import { OrderItem } from './entities/order-item.entity';
import { OrderReturnItem } from './entities/order-return-item.entity';
import { OrderReturn } from './entities/order-return.entity';
import { Order } from './entities/order.entity';
import { OrderReturnsController } from './order-returns.controller';
import { OrderReturnsService } from './order-returns.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Customer,
      Order,
      OrderItem,
      OrderReturn,
      OrderReturnItem,
    ]),
    PricingModule,
    ExchangeRatesModule,
    WarehouseModule,
    CashModule,
  ],
  controllers: [CustomersController, OrdersController, OrderReturnsController],
  providers: [CustomersService, OrdersService, OrderReturnsService],
  exports: [CustomersService, OrdersService],
})
export class SalesModule {}
