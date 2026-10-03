import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { AccessTokenPayload } from '../auth/auth.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../shared/decorators/current-user.decorator';
import { Roles } from '../shared/decorators/roles.decorator';
import { RolesGuard } from '../shared/guards/roles.guard';
import { CreateOrderReturnDto } from './dto/order-return.dto';
import { OrderReturnsService } from './order-returns.service';
import { SALES_EDITORS, SALES_READERS } from './sales.roles';

@Controller('orders/:orderId/returns')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...SALES_READERS)
@ApiBearerAuth()
export class OrderReturnsController {
  constructor(private readonly service: OrderReturnsService) {}

  @Get()
  list(@Param('orderId', ParseIntPipe) orderId: number) {
    return this.service.list(orderId);
  }

  @Post()
  @Roles(...SALES_EDITORS)
  create(
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: CreateOrderReturnDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.service.create(orderId, dto, actor.sub);
  }
}
