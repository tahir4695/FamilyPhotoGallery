import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login').then(m => m.Login)
  },
  {
    path: 'gallery',
    loadComponent: () =>
      import('./pages/gallery/gallery').then(m => m.Gallery)
  },
  {
    path: 'photo/:id',
    loadComponent: () =>
      import('./pages/photo-viewer/photo-viewer')
        .then(m => m.PhotoViewer)
  }
  ,
  {
    path: '**',
    redirectTo: 'login'
  }
];