import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../shared/decorators/roles.decorator';
import { RolesGuard } from '../shared/guards/roles.guard';
import { CashAccountsService } from './cash-accounts.service';
import { CASH_EDITORS, CASH_READERS } from './cash.roles';
import {
  CreateCashAccountDto,
  UpdateCashAccountDto,
} from './dto/cash-account.dto';

@Controller('cash-accounts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...CASH_READERS)
@ApiBearerAuth()
export class CashAccountsController {
  constructor(private readonly service: CashAccountsService) {}

  @Get()
  findAll(
    @Query('includeInactive', new DefaultValuePipe(false), ParseBoolPipe)
    includeInactive: boolean,
  ) {
    return this.service.findAllWithBalances(includeInactive);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(...CASH_EDITORS)
  create(@Body() dto: CreateCashAccountDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(...CASH_EDITORS)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCashAccountDto,
  ) {
    return this.service.update(id, dto);
  }
}
