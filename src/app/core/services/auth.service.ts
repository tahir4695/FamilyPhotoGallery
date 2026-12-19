import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { LoginRequest } from '../../models/login-request.model';
import { AuthResponse } from '../../models/auth-response.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/Auth`;

  login(credentials: LoginRequest): Observable<AuthResponse> {

    return this.http.post<AuthResponse>(
      this.apiUrl,
      credentials
    ).pipe(
      tap(response => this.saveTokens(response))
    );
  }

  refreshToken(): Observable<AuthResponse> {

    const refreshToken = sessionStorage.getItem('refreshToken');

    const params = new HttpParams()
      .set('refreshToken', refreshToken ?? '');

    return this.http.get<AuthResponse>(
      `${this.apiUrl}/getNewToken`,
      { params }
    ).pipe(
      tap(response => this.saveTokens(response))
    );
  }

  private saveTokens(response: AuthResponse): void {

    sessionStorage.setItem('accessToken', response.accessToken);
    sessionStorage.setItem('refreshToken', response.refreshToken);
  }

  getAccessToken(): string | null {
    return sessionStorage.getItem('accessToken');
  }

  logout(): void {
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('refreshToken');
  }

  isLoggedIn(): boolean {
    return !!this.getAccessToken();
  }
}