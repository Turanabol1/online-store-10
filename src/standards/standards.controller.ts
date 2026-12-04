import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../users/enums/role.enum.js';
import { CreateStandardDto } from './dto/create-standard.dto.js';
import { StandardsService } from './standards.service.js';

@Controller('standards')
export class StandardsController {
  constructor(private readonly standardsService: StandardsService) {}

  @Roles(Role.Admin, Role.Supplier)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateStandardDto) {
    return this.standardsService.create(dto);
  }

  @Public()
  @Get()
  findAll() {
    return this.standardsService.findAll();
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.standardsService.findOne(id);
  }
}
