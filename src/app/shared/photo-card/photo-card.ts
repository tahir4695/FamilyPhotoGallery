import {
  Component,
  ChangeDetectorRef,
  Input,
  OnInit,
  OnDestroy,
  inject
} from '@angular/core';

import { DatePipe } from '@angular/common';

import { Photo } from '../../models/photo.model';
import { PhotoService } from '../../core/services/photo.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-photo-card',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './photo-card.html',
  styleUrl: './photo-card.scss'
})
export class PhotoCard implements OnInit, OnDestroy {

  @Input({ required: true }) photo!: Photo;

  private photoService = inject(PhotoService);
  private changeDetector = inject(ChangeDetectorRef);

  thumbnailUrl: string | null = null;
  loading = true;
  error = false;

  private router = inject(Router);

  openPhoto(): void {
    this.router.navigate(['/photo', this.photo.id]);
  }
  ngOnInit(): void {
    console.log('PhotoCard initialized:', this.photo);
    this.loadThumbnail();
  }

  loadThumbnail(): void {
    console.log('Calling thumbnail API:', this.photo.id);
    this.photoService.getThumbnail(this.photo.id).subscribe({
      next: (blob) => {
        console.log('Thumbnail received:', this.photo.id, blob);
        this.thumbnailUrl = URL.createObjectURL(blob);
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (err) => {
        console.error('Thumbnail loading failed:', err);
        this.loading = false;
        this.error = true;
        this.changeDetector.markForCheck();
      }
    });
  }

  ngOnDestroy(): void {
    if (this.thumbnailUrl) {
      URL.revokeObjectURL(this.thumbnailUrl);
    }
  }
}