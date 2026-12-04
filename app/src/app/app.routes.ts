import { Routes } from '@angular/router';
import { authGuard } from './guards/auth-guard';

export const routes: Routes = [

  // Ruta inicial
  {
    path: '',
    redirectTo: 'gastos',
    pathMatch: 'full'
  },

  // Rutas de acceso público
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.page')
        .then(pagina => pagina.LoginPage)
  },
  {
    path: 'registro',
    loadComponent: () =>
      import('./pages/registro/registro.page')
        .then(pagina => pagina.RegistroPage)
  },

  // Rutas protegidas
  {
    path: 'gastos',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/gastos/gastos.page')
        .then(pagina => pagina.GastosPage)
  },
  {
    path: 'nuevo-gasto',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/nuevo-gasto/nuevo-gasto.page')
        .then(pagina => pagina.NuevoGastoPage)
  },

  // Redirección de rutas desconocidas
  {
    path: '**',
    redirectTo: 'gastos'
  }

];