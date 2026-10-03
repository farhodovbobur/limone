import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { AccessTokenPayload } from '../auth/auth.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../shared/decorators/current-user.decorator';
import { Roles } from '../shared/decorators/roles.decorator';
import { RolesGuard } from '../shared/guards/roles.guard';
import { CreateOrderDto, OrderQueryDto } from './dto/order.dto';
import { OrdersService } from './orders.service';
import { SALES_EDITORS, SALES_READERS } from './sales.roles';

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...SALES_READERS)
@ApiBearerAuth()
export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  @Get()
  list(@Query() query: OrderQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(...SALES_EDITORS)
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.service.create(dto, actor.sub);
  }
}
