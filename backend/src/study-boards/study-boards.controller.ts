import { BadRequestException, Controller, Get, Post, Put, Delete, Body, Param, ParseUUIDPipe, UploadedFile, UseGuards, UseInterceptors, Request } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { imageType, storeImage } from '../common/image-store.js';
import { StudyBoardsService } from './study-boards.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { BoardDataDto, BoardNameDto } from './study-boards.dto.js';

const imageUpload = { storage: memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } };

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

  /** A picture for one of the caller's boards. The drawing keeps the returned address, so every device sees it. */
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  @Post(':id/images')
  @UseInterceptors(FileInterceptor('file', imageUpload))
  async addImage(@Param('id', ParseUUIDPipe) id: string, @Request() req: any, @UploadedFile() file?: Express.Multer.File) {
    await this.studyBoardsService.findOne(id, req.user.id); // 404 unless the board is theirs
    const type = file && imageType(file.buffer);
    if (!file || !type) throw new BadRequestException('Chỉ chấp nhận ảnh định dạng JPG, PNG, WebP hoặc GIF.');
    return { url: await storeImage('boards', req.user.id, file.buffer, type, id) };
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
