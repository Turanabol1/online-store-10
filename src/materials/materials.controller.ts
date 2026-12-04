import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RequestIdService } from '../shared/request-id.service.js';
import { Role } from '../users/enums/role.enum.js';
import { CreateMaterialDto } from './dto/create-material.dto.js';
import { UpdateMaterialDto } from './dto/update-material.dto.js';
import { MaterialsService } from './materials.service.js';

@Controller('materials')
export class MaterialsController {
  private readonly logger = new Logger(MaterialsController.name);

  constructor(
    private readonly materialsService: MaterialsService,
    private readonly requestId: RequestIdService,
  ) {}

  @Public()
  @Get()
  @Header('X-API-Version', '1.0')
  @Header('X-Service-Status', 'operational')
  findAll(@Query('standard') standard?: string) {
    this.logger.log(
      `[req ${this.requestId.id}] GET /materials${standard ? `?standard=${standard}` : ''}`,
    );
    return this.materialsService.findAll(standard);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`[req ${this.requestId.id}] GET /materials/${id}`);
    return this.materialsService.findOne(id);
  }

  @Roles(Role.Admin, Role.Supplier)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createDto: CreateMaterialDto) {
    this.logger.log(`[req ${this.requestId.id}] POST /materials`);
    return this.materialsService.create(createDto);
  }

  @Roles(Role.Admin, Role.Supplier)
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() updateDto: UpdateMaterialDto) {
    this.logger.log(`[req ${this.requestId.id}] PATCH /materials/${id}`);
    return this.materialsService.update(id, updateDto);
  }

  @Roles(Role.Admin, Role.Supplier)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`[req ${this.requestId.id}] DELETE /materials/${id}`);
    return this.materialsService.remove(id);
  }
}
