import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpHeaders, HttpResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, vi } from 'vitest';

import heic2any from 'heic2any';
import { PhotoService } from '../../core/services/photo.service';
import { PhotoViewer } from './photo-viewer';

vi.mock('heic2any', () => ({
  default: vi.fn()
}));

describe('PhotoViewer', () => {
  let component: PhotoViewer;
  let fixture: ComponentFixture<PhotoViewer>;
  let originalPhoto: Subject<Blob>;
  let downloadResponse: Subject<HttpResponse<Blob>>;
  let downloadRequestCount: number;
  let downloadRequestedId: number | null;

  beforeEach(async () => {
    originalPhoto = new Subject<Blob>();
    downloadResponse = new Subject<HttpResponse<Blob>>();
    downloadRequestCount = 0;
    downloadRequestedId = null;

    await TestBed.configureTestingModule({
      imports: [PhotoViewer],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => key === 'id' ? '42' : null
              }
            }
          }
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
        {
          provide: PhotoService,
          useValue: {
            getOriginal: () => originalPhoto,
            downloadPhoto: (id: number) => {
              downloadRequestCount++;
              downloadRequestedId = id;
              return downloadResponse;
            }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PhotoViewer);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders the original image when the Blob arrives', async () => {
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:photo',
      revokeObjectURL: () => undefined
    });

    originalPhoto.next(new Blob(['photo'], { type: 'image/jpeg' }));
    await vi.waitFor(() => expect(component.loading).toBe(false));

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.loading).toBe(false);
    expect(compiled.querySelector('p')).toBeNull();
    expect(compiled.querySelector('img')?.getAttribute('src')).toBe('blob:photo');

    const image = compiled.querySelector('img');
    expect(image).not.toBeNull();
    Object.defineProperty(image, 'naturalWidth', { configurable: true, value: 4032 });
    Object.defineProperty(image, 'naturalHeight', { configurable: true, value: 3024 });
    image?.dispatchEvent(new Event('load'));
    await fixture.whenStable();

    expect(compiled.textContent).toContain('4032 × 3024 px');
    const toggleButton = compiled.querySelector('.viewer-controls button') as HTMLButtonElement;
    toggleButton.click();
    await fixture.whenStable();
    expect(compiled.querySelector('.viewer-image-viewport')?.classList.contains('native-size')).toBe(true);
  });

  it('converts HEIC to lossless PNG for browser display', async () => {
    vi.mocked(heic2any).mockResolvedValue(
      new Blob(['converted'], { type: 'image/png' })
    );
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:converted',
      revokeObjectURL: () => undefined
    });

    const original = new Blob(['heic'], { type: 'image/heic' });
    originalPhoto.next(original);
    await vi.waitFor(() => expect(heic2any).toHaveBeenCalled());
    await vi.waitFor(() => expect(component.loading).toBe(false));

    expect(heic2any).toHaveBeenCalledWith({
      blob: original,
      toType: 'image/png'
    });
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('img')?.getAttribute('src')
    ).toBe('blob:converted');
  });

  it('downloads the original blob with the filename from Content-Disposition', async () => {
    let downloadedFilename = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloadedFilename = this.download;
    });

    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:download',
      revokeObjectURL
    });

    const button = (fixture.nativeElement as HTMLElement)
      .querySelector('.download-button') as HTMLButtonElement;
    button.click();
    fixture.detectChanges();

    expect(component.downloading).toBe(true);
    expect(button.disabled).toBe(true);
    expect(downloadRequestCount).toBe(1);
    expect(downloadRequestedId).toBe(42);

    component.downloadOriginal();
    expect(downloadRequestCount).toBe(1);

    const original = new Blob(['original-file'], { type: 'image/jpeg' });
    downloadResponse.next(new HttpResponse({
      body: original,
      headers: new HttpHeaders({
        'Content-Disposition': 'attachment; filename="Family photo.jpg"'
      })
    }));

    await vi.waitFor(() => expect(component.downloading).toBe(false));
    expect(component.downloading).toBe(false);
    expect(component.downloadError).toBe('');
    expect(downloadedFilename).toBe('Family photo.jpg');

    await new Promise<void>((resolve) => window.setTimeout(resolve, 1010));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:download');
  });

  it('shows a useful message when the download endpoint returns 404', () => {
    component.downloadOriginal();
    downloadResponse.error(new HttpErrorResponse({ status: 404, statusText: 'Not Found' }));

    expect(component.downloading).toBe(false);
    expect(component.downloadError).toBe('The original photo could not be found.');
  });

  it('adds an image extension when the API content type is generic and CORS hides the filename', async () => {
    let downloadedFilename = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloadedFilename = this.download;
    });
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:download',
      revokeObjectURL: vi.fn()
    });

    component.downloadOriginal();
    const jpeg = new Blob(
      [new Uint8Array([0xff, 0xd8, 0xff, 0x00])],
      { type: 'application/octet-stream' }
    );
    downloadResponse.next(new HttpResponse({ body: jpeg }));

    await vi.waitFor(() => expect(downloadedFilename).toBe('photo-42.jpg'));
    await new Promise<void>((resolve) => window.setTimeout(resolve, 1010));
  });
});
