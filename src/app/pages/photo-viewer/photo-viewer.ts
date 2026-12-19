
import { ChangeDetectorRef, Component, OnInit, OnDestroy, inject } from '@angular/core';
import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { PhotoService } from '../../core/services/photo.service';

@Component({
  selector: 'app-photo-viewer',
  standalone: true,
  imports: [],
  templateUrl: './photo-viewer.html',
  styleUrl: './photo-viewer.scss'
})
export class PhotoViewer implements OnInit, OnDestroy {

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private photoService = inject(PhotoService);
  private changeDetector = inject(ChangeDetectorRef);
  private destroyed = false;

  photoId: number | null = null;
  imageUrl: string | null = null;
  loading = true;
  error = false;
  downloading = false;
  downloadError = '';
  nativeSize = false;
  imageWidth = 0;
  imageHeight = 0;

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isInteger(id) || id <= 0) {
      this.error = true;
      this.loading = false;
      return;
    }

    this.photoId = id;
    this.photoService.getOriginal(id).subscribe({
      next: (blob) => {
        console.log('Blob received:', blob);
        console.log('Blob size:', blob.size);
        console.log('Blob type:', blob.type);

        this.getDisplayBlob(blob)
          .then((displayBlob) => {
            if (this.destroyed) {
              return;
            }

            this.imageUrl = URL.createObjectURL(displayBlob);
            console.log('Image URL:', this.imageUrl);
            this.loading = false;
            this.changeDetector.markForCheck();
          })
          .catch((err: unknown) => {
            if (this.destroyed) {
              return;
            }

            console.error('Original photo decoding failed:', err);
            this.loading = false;
            this.error = true;
            this.changeDetector.markForCheck();
          });
      },
      error: (err) => {
        console.error('Original photo loading failed:', err);
        this.loading = false;
        this.error = true;
        this.changeDetector.markForCheck();
      }
    });
  }

  toggleNativeSize(): void {
    this.nativeSize = !this.nativeSize;
  }

  downloadOriginal(): void {
    const id = this.photoId;
    if (id === null || this.downloading) {
      return;
    }

    this.downloading = true;
    this.downloadError = '';
    this.changeDetector.markForCheck();

    this.photoService.downloadPhoto(id).subscribe({
      next: (response) => {
        this.saveDownload(response, id).catch((err: unknown) => {
          console.error('Could not prepare the original photo download:', err);
          this.downloadError = 'Could not prepare the download. Please try again.';
          this.downloading = false;
          this.changeDetector.markForCheck();
        });
      },
      error: (err: unknown) => {
        console.error('Original photo download failed:', err);
        this.downloadError = this.getDownloadErrorMessage(err);
        this.downloading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  setImageDimensions(event: Event): void {
    const image = event.currentTarget;
    if (!(image instanceof HTMLImageElement)) {
      return;
    }

    this.imageWidth = image.naturalWidth;
    this.imageHeight = image.naturalHeight;
  }

  goBack(): void {
    this.router.navigate(['/gallery']);
  }

  ngOnDestroy(): void {
    this.destroyed = true;

    if (this.imageUrl) {
      URL.revokeObjectURL(this.imageUrl);
    }
  }

  private async getDisplayBlob(blob: Blob): Promise<Blob> {
    if (!(await this.isHeic(blob))) {
      return blob;
    }

    const { default: convertHeic } = await import('heic2any');
    const converted = await convertHeic({
      blob,
      toType: 'image/png'
    });

    if (Array.isArray(converted)) {
      throw new Error('HEIC conversion returned multiple images.');
    }

    return converted;
  }

  private async saveDownload(response: HttpResponse<Blob>, id: number): Promise<void> {
    const blob = response.body;
    if (!blob || blob.size === 0) {
      this.downloadError = 'The server returned an empty photo file.';
      this.downloading = false;
      this.changeDetector.markForCheck();
      return;
    }

    const filename = await this.getDownloadFilename(
      response.headers.get('Content-Disposition'),
      blob.type || response.headers.get('Content-Type') || '',
      blob,
      id
    );

    let downloadUrl: string | null = null;
    let anchor: HTMLAnchorElement | null = null;

    try {
      downloadUrl = URL.createObjectURL(blob);
      anchor = document.createElement('a');
      anchor.href = downloadUrl;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
    } catch (err) {
      console.error('Could not start the original photo download:', err);
      this.downloadError = 'Could not start the download. Please try again.';
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
        downloadUrl = null;
      }
    } finally {
      anchor?.remove();
      if (downloadUrl) {
        const urlToRevoke = downloadUrl;
        window.setTimeout(() => URL.revokeObjectURL(urlToRevoke), 1000);
      }
      this.downloading = false;
      this.changeDetector.markForCheck();
    }
  }

  private async getDownloadFilename(
    contentDisposition: string | null,
    contentType: string,
    blob: Blob,
    id: number
  ): Promise<string> {
    let filename: string | null = null;

    if (contentDisposition) {
      const extendedFilename = /filename\*\s*=\s*UTF-8'[^']*'([^;]+)/i.exec(contentDisposition);
      if (extendedFilename) {
        try {
          filename = decodeURIComponent(extendedFilename[1].trim().replace(/^"|"$/g, ''));
        } catch (err) {
          console.warn('Invalid encoded filename in Content-Disposition:', err);
        }
      }

      if (!filename) {
        const quotedFilename = /filename\s*=\s*"([^"]*)"/i.exec(contentDisposition);
        const unquotedFilename = /filename\s*=\s*([^;]+)/i.exec(contentDisposition);
        filename = quotedFilename?.[1] ?? unquotedFilename?.[1]?.trim() ?? null;
      }
    }

    const safeFilename = filename
      ?.split(/[\\/]/)
      .pop()
      ?.replace(/[\u0000-\u001f\u007f]/g, '')
      .trim();

    if (safeFilename && safeFilename !== '.' && safeFilename !== '..') {
      return safeFilename;
    }

    const extension = await this.getFileExtension(contentType, blob);
    return `photo-${id}${extension}`;
  }

  private async getFileExtension(contentType: string, blob: Blob): Promise<string> {
    const mimeType = contentType.split(';', 1)[0].trim().toLowerCase();
    const extensions: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/heic': '.heic',
      'image/heif': '.heif',
      'image/heic-sequence': '.heic',
      'image/heif-sequence': '.heif',
      'image/gif': '.gif',
      'image/webp': '.webp',
      'image/tiff': '.tif'
    };

    if (extensions[mimeType]) {
      return extensions[mimeType];
    }

    if (mimeType && mimeType !== 'application/octet-stream') {
      return '';
    }

    const bytes = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return '.jpg';
    }

    if (bytes[0] === 0x89 && String.fromCharCode(...bytes.slice(1, 4)) === 'PNG') {
      return '.png';
    }

    if (String.fromCharCode(...bytes.slice(0, 4)) === 'GIF8') {
      return '.gif';
    }

    if (
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
    ) {
      return '.webp';
    }

    const fileTypeBox = bytes.slice(4, 64);
    if (String.fromCharCode(...fileTypeBox.slice(0, 4)) === 'ftyp') {
      const brands: string[] = [];
      for (let offset = 4; offset + 4 <= fileTypeBox.length; offset += 4) {
        brands.push(String.fromCharCode(...fileTypeBox.slice(offset, offset + 4)));
      }

      if (brands.some((brand) => ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs'].includes(brand))) {
        return '.heic';
      }
      if (brands.includes('avif') || brands.includes('avis')) {
        return '.avif';
      }
      if (brands.includes('mif1') || brands.includes('msf1')) {
        return '.heif';
      }
    }

    return '';
  }

  private getDownloadErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 404) {
        return 'The original photo could not be found.';
      }
      if (error.status === 401 || error.status === 403) {
        return 'You are not authorized to download this photo. Please sign in again.';
      }
    }

    return 'Unable to download this photo. Check your connection and try again.';
  }

  private async isHeic(blob: Blob): Promise<boolean> {
    const contentType = blob.type.toLowerCase();
    if (contentType.includes('heic') || contentType.includes('heif')) {
      return true;
    }

    if (contentType && contentType !== 'application/octet-stream') {
      return false;
    }

    const fileTypeBox = new Uint8Array(await blob.slice(4, 64).arrayBuffer());
    if (String.fromCharCode(...fileTypeBox.slice(0, 4)) !== 'ftyp') {
      return false;
    }

    const brands: string[] = [];
    for (let offset = 4; offset + 4 <= fileTypeBox.length; offset += 4) {
      brands.push(String.fromCharCode(...fileTypeBox.slice(offset, offset + 4)));
    }

    const heicBrands = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs'];
    if (brands.some((brand) => heicBrands.includes(brand))) {
      return true;
    }

    const hasHeifBrand = brands.includes('mif1') || brands.includes('msf1');
    const hasAvifBrand = brands.includes('avif') || brands.includes('avis');
    return hasHeifBrand && !hasAvifBrand;
  }
}
