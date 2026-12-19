import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';

import { Photo } from '../../models/photo.model';
import { PhotoService } from '../../core/services/photo.service';
import { AuthService } from '../../core/services/auth.service';
import { PhotoCard } from '../../shared/photo-card/photo-card';

@Component({
  selector: 'app-gallery',
  standalone: true,
  imports: [PhotoCard],
  templateUrl: './gallery.html',
  styleUrl: './gallery.scss'
})
export class Gallery implements OnInit {

  private photoService = inject(PhotoService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);

  photos: Photo[] = [];

  loading = true;
  errorMessage = '';

  ngOnInit(): void {
    this.loadPhotos();
  }

  loadPhotos(): void {

    this.loading = true;
    this.errorMessage = '';

    this.photoService.getPhotos().subscribe({

      next: (response) => {
        console.log('Photos received:', response);
        console.log('Number of photos:', response.length);
        this.photos = response;
        this.loading = false;
        this.changeDetector.markForCheck();
      },

      error: (error) => {
        console.error('Failed to load photos:', error);
        this.loading = false;
        this.errorMessage = 'Unable to load photos. Please try again.';
        this.changeDetector.markForCheck();
      }

    });
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}