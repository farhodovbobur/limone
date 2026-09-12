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
import type { AccessTokenPayload } from '../auth/auth.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../shared/decorators/current-user.decorator';
import { Roles } from '../shared/decorators/roles.decorator';
import { RolesGuard } from '../shared/guards/roles.guard';
import { CATALOG_EDITORS, CATALOG_READERS } from './catalog.roles';
import {
  CreateProductVariantsDto,
  UpdateProductVariantDto,
} from './dto/product-variant.dto';
import { ProductBarcodesService } from './product-barcodes.service';
import { ProductVariantsService } from './product-variants.service';

@Controller('product-variants')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...CATALOG_READERS)
@ApiBearerAuth()
export class ProductVariantsController {
  constructor(
    private readonly service: ProductVariantsService,
    private readonly barcodes: ProductBarcodesService,
  ) {}

  @Get()
  list(
    @Query('includeInactive', new DefaultValuePipe(false), ParseBoolPipe)
    includeInactive: boolean,
    @Query('productId', new ParseIntPipe({ optional: true }))
    productId?: number,
    @Query('sizeId', new ParseIntPipe({ optional: true })) sizeId?: number,
    @Query('colorId', new ParseIntPipe({ optional: true })) colorId?: number,
  ) {
    return this.service.list({ includeInactive, productId, sizeId, colorId });
  }

  /**
   * The scan entry point: 200 found · 404 unknown (learnable) · 400 mistyped.
   * Above `:id`, like every literal route.
   */
  @Get('by-code')
  findByCode(@Query('code') code?: unknown) {
    return this.barcodes.resolve(code);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(...CATALOG_EDITORS)
  create(
    @Body() dto: CreateProductVariantsDto,
    @CurrentUser() actor: AccessTokenPayload,
  ) {
    return this.service.create(dto, actor.sub);
  }

  @Patch(':id')
  @Roles(...CATALOG_EDITORS)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductVariantDto,
  ) {
    return this.service.update(id, dto);
  }
}
