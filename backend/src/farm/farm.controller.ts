import { Body, Controller, Get, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CropDto, PlantDto, SlotDto } from './farm.dto.js';
import { FarmService } from './farm.service.js';

/** Everything here acts on the signed-in learner only: the id always comes from the token, never from the request. */
@Controller('farm')
@UseGuards(JwtAuthGuard)
export class FarmController {
  constructor(private readonly service: FarmService) {}

  private id(req: any): number {
    return req.user?.id ?? req.user?.sub;
  }

  @Get()
  state(@Request() req: any) {
    return this.service.getState(this.id(req));
  }

  @Post('seeds')
  buySeed(@Request() req: any, @Body() body: CropDto) {
    return this.service.buySeed(this.id(req), body);
  }

  @Post('unlock')
  unlock(@Request() req: any, @Body() body: SlotDto) {
    return this.service.unlock(this.id(req), body);
  }

  @Post('plant')
  plant(@Request() req: any, @Body() body: PlantDto) {
    return this.service.plant(this.id(req), body);
  }

  @Post('harvest')
  harvest(@Request() req: any, @Body() body: SlotDto) {
    return this.service.harvest(this.id(req), body);
  }

  @Post('sell')
  sell(@Request() req: any, @Body() body: CropDto) {
    return this.service.sell(this.id(req), body);
  }

  @Post('eat')
  eat(@Request() req: any, @Body() body: CropDto) {
    return this.service.eat(this.id(req), body);
  }

  @Post('test-grow')
  testGrow(@Request() req: any, @Body() body: SlotDto) {
    return this.service.testGrow(this.id(req), body);
  }
}
