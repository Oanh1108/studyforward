import { Body, Controller, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CommunicationService } from './communication.service.js';
import { ChatRequestDto } from './communication.dto.js';

@Controller('communication')
@UseGuards(JwtAuthGuard)
export class CommunicationController {
  constructor(private readonly communicationService: CommunicationService) {}

  @Post('chat')
  chat(@Request() req: any, @Body() body: ChatRequestDto) {
    return this.communicationService.chat(req.user?.id ?? req.user?.sub, body);
  }
}
