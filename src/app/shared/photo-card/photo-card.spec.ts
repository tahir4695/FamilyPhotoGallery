import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EMPTY } from 'rxjs';

import { PhotoService } from '../../core/services/photo.service';
import { PhotoCard } from './photo-card';

describe('PhotoCard', () => {
  let component: PhotoCard;
  let fixture: ComponentFixture<PhotoCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PhotoCard],
      providers: [
        {
          provide: PhotoService,
          useValue: { getThumbnail: () => EMPTY }
        }
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PhotoCard);
    fixture.componentRef.setInput('photo', {
      id: 1,
      fileName: 'photo.jpg',
      contentType: 'image/jpeg',
      fileSize: 1,
      createdAt: new Date().toISOString()
    });
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
