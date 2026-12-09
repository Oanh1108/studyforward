import { Controller, Get } from '@nestjs/common';
import { AdminService } from './admin.service.js';

@Controller('site-theme')
export class SiteThemeController {
  constructor(private readonly adminService: AdminService) {}

  /** Public endpoint so every visitor and learner receives the active 2027 holiday theme selected by Admin. */
  @Get()
  getSiteTheme() {
    return this.adminService.getSiteTheme();
  }
}
