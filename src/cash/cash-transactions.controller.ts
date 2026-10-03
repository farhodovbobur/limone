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
import { CashLedgerService } from './cash-ledger.service';
import { CashTransactionsService } from './cash-transactions.service';
import { CASH_EDITORS, CASH_READERS } from './cash.roles';
import { CashTransactionQueryDto } from './dto/cash-query.dto';
import {
  CreateCashEntryDto,
  CreateCashTransferDto,
  ReverseCashEntryDto,
} from './dto/cash-transaction.dto';

@Controller('cash-transactions')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...CASH_READERS)
@ApiBearerAuth()
export class CashTransactionsController {
  constructor(
    private readonly transactions: CashTransactionsService,
    private readonly ledger: CashLedgerService,
  ) {}

  @Get()
  list(@Query() query: CashTransactionQueryDto) {
    return this.transactions.list(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.transactions.findOne(id);
  }

  @Post()
  @Roles(...CASH_EDITORS)
  create(
    @Body() dto: CreateCashEntryDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.ledger.post(dto, actor.sub);
  }

  @Post('transfer')
  @Roles(...CASH_EDITORS)
  transfer(
    @Body() dto: CreateCashTransferDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.ledger.transfer(dto, actor.sub);
  }

  @Post(':id/reverse')
  @Roles(...CASH_EDITORS)
  reverse(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReverseCashEntryDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.ledger.reverse(id, dto, actor.sub);
  }
}
