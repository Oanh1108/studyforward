import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards, Query } from '@nestjs/common';
import { courseOf } from '../common/course-language.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';
import { ScenarioDto } from './communication-scenario.dto.js';
import { CommunicationScenarioService } from './communication-scenario.service.js';

/** Learners read the custom scenarios; only an admin changes them. */
@Controller('communication/scenarios')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CommunicationScenarioController {
  constructor(private readonly service: CommunicationScenarioService) {}

  @Get()
  list(@Query('language') language?: string) {
    return this.service.list(courseOf(language));
  }

  @Get('admin')
  @Roles(UserRole.ADMIN)
  adminList(@Query('language') language?: string) {
    return this.service.adminList(courseOf(language));
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: ScenarioDto) {
    return this.service.create(body);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() body: ScenarioDto) {
    return this.service.update(Number(id), body);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.service.remove(Number(id));
  }
}
