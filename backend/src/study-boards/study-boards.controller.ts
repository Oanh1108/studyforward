import { Controller, Get, Post, Put, Delete, Body, Param, ParseUUIDPipe, UseGuards, Request } from '@nestjs/common';
import { StudyBoardsService } from './study-boards.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { BoardDataDto, BoardNameDto } from './study-boards.dto.js';

@Controller('study-boards')
@UseGuards(JwtAuthGuard)
export class StudyBoardsController {
  constructor(private readonly studyBoardsService: StudyBoardsService) {}

  @Get()
  async findAll(@Request() req: any) {
    return this.studyBoardsService.findAllByUser(req.user.id);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: any) {
    return this.studyBoardsService.findOne(id, req.user.id);
  }

  @Post()
  async create(@Body() dto: BoardNameDto, @Request() req: any) {
    return this.studyBoardsService.create(req.user.id, dto.name);
  }

  /** Saves the drawing. A 409 means the board was saved from somewhere else since the client loaded it. */
  @Put(':id/data')
  async updateData(@Param('id', ParseUUIDPipe) id: string, @Body() dto: BoardDataDto, @Request() req: any) {
    return this.studyBoardsService.updateData(id, req.user.id, dto.data, dto.version);
  }

  @Put(':id/name')
  async updateName(@Param('id', ParseUUIDPipe) id: string, @Body() dto: BoardNameDto, @Request() req: any) {
    return this.studyBoardsService.updateName(id, req.user.id, dto.name);
  }

  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: any) {
    return this.studyBoardsService.remove(id, req.user.id);
  }
}
