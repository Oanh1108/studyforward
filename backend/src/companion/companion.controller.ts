import { Body, Controller, Get, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CompanionService } from './companion.service.js';
import { AdoptPetDto, BuyDto, CreateCompanionDto, EquipDto, FeedDto, RenameDto } from './companion.dto.js';

/** Everything here acts on the signed-in learner only: the id always comes from the token, never from the request. */
@Controller('companion')
@UseGuards(JwtAuthGuard)
export class CompanionController {
  constructor(private readonly service: CompanionService) {}

  private id(req: any): number {
    return req.user?.id ?? req.user?.sub;
  }

  @Get()
  state(@Request() req: any) {
    return this.service.getState(this.id(req));
  }

  @Post()
  create(@Request() req: any, @Body() body: CreateCompanionDto) {
    return this.service.create(this.id(req), body);
  }

  @Patch()
  rename(@Request() req: any, @Body() body: RenameDto) {
    return this.service.rename(this.id(req), body);
  }

  @Post('buy')
  buy(@Request() req: any, @Body() body: BuyDto) {
    return this.service.buy(this.id(req), body);
  }

  @Post('pet')
  adoptPet(@Request() req: any, @Body() body: AdoptPetDto) {
    return this.service.adoptPet(this.id(req), body);
  }

  @Post('equip')
  equip(@Request() req: any, @Body() body: EquipDto) {
    return this.service.equip(this.id(req), body);
  }

  @Post('feed')
  feed(@Request() req: any, @Body() body: FeedDto) {
    return this.service.feed(this.id(req), body);
  }
}
