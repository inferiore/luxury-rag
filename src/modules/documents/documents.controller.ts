import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DocumentsService } from './documents.service';
import { UploadResponseDto } from './dto/upload-tours.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { PaginatedResponseDto } from './dto/paginated-response.dto';
import { DocumentResponseDto } from './dto/document-response.dto';
import { ChunkResponseDto } from './dto/chunk-response.dto';
import {
  RetryChunkResponseDto,
  RetryFailedChunksResponseDto,
} from './dto/retry-response.dto';
import { RateLimit } from '../auth/decorators/rate-limit.decorator';
import { AllowApiKey } from '../auth/decorators/allow-api-key.decorator';
import { Roles } from '../auth/decorators/roles.decorator';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

// Sesión web o API key servidor-a-servidor (spec 13). Subir y reintentar:
// solo admin (o la integración con API key).
@Controller('documents')
@AllowApiKey()
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post('upload')
  @Roles('admin')
  @HttpCode(HttpStatus.ACCEPTED)
  @RateLimit('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_FILE_SIZE_BYTES },
    }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<UploadResponseDto> {
    if (!file) {
      throw new BadRequestException("El campo 'file' es requerido");
    }
    return this.documentsService.upload(file);
  }

  @Get()
  async list(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResponseDto<DocumentResponseDto>> {
    return this.documentsService.listDocuments(query.page, query.limit);
  }

  @Get(':id')
  async getById(@Param('id') id: string): Promise<DocumentResponseDto> {
    return this.documentsService.getDocumentById(id);
  }

  @Get(':id/chunks')
  async listChunks(
    @Param('id') id: string,
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResponseDto<ChunkResponseDto>> {
    return this.documentsService.listChunksByDocument(
      id,
      query.page,
      query.limit,
    );
  }

  @Post(':documentId/chunks/:chunkId/retry')
  @Roles('admin')
  @HttpCode(HttpStatus.ACCEPTED)
  async retryChunk(
    @Param('documentId') documentId: string,
    @Param('chunkId') chunkId: string,
  ): Promise<RetryChunkResponseDto> {
    return this.documentsService.retryChunk(documentId, chunkId);
  }

  @Post(':id/retry-failed-chunks')
  @Roles('admin')
  @HttpCode(HttpStatus.ACCEPTED)
  async retryFailedChunks(
    @Param('id') id: string,
  ): Promise<RetryFailedChunksResponseDto> {
    return this.documentsService.retryFailedChunks(id);
  }
}
