import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../shared/decorators/roles.decorator';
import { RolesGuard } from '../shared/guards/roles.guard';
import { CashReportService } from './cash-report.service';
import { CASH_READERS } from './cash.roles';
import { DailyCashReportQueryDto } from './dto/cash-query.dto';

@Controller('cash-report')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...CASH_READERS)
@ApiBearerAuth()
export class CashReportController {
  constructor(private readonly service: CashReportService) {}

  @Get('daily')
  daily(@Query() query: DailyCashReportQueryDto) {
    return this.service.daily(query.date, query.accountId);
  }
}
