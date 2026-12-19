import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Photo } from '../../models/photo.model';

@Injectable({
  providedIn: 'root'
})
export class PhotoService {

  private http = inject(HttpClient);

  private apiUrl = `${environment.apiUrl}/api/Photos`;

  getPhotos(): Observable<Photo[]> {
    return this.http.get<Photo[]>(this.apiUrl);
  }

  getThumbnail(id: number): Observable<Blob> {
    return this.http.get(
      `${this.apiUrl}/${id}/thumbnail`,
      { responseType: 'blob' }
    );
  }

  getOriginal(id: number): Observable<Blob> {
    return this.http.get(
      `${this.apiUrl}/${id}/view`,
      { responseType: 'blob' }
    );
  }

  downloadPhoto(id: number): Observable<HttpResponse<Blob>> {
    return this.http.get(
      `${this.apiUrl}/${id}/download`,
      { observe: 'response', responseType: 'blob' }
    );
  }
}